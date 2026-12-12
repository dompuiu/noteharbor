//! Browser-attach fetch (via `chromiumoxide`): connect over CDP, reuse or open
//! a tab, and read the page until its parser can find fields.

use std::time::{Duration, Instant};

use serde_json::Value;

use chromiumoxide::cdp::browser_protocol::target::TargetId;

use super::parsers::{content_ready, ready_budget, ScraperKind};
use super::urls::{
    build_cdp_hint, is_http_url, normalize_navigation_timeout_ms, resolve_page_plan, PagePlan,
};

/// Delay between readiness polls.
pub const READY_POLL_INTERVAL_MS: u64 = 300;

/// Best-effort OS command that raises the scrape browser window above the
/// Editor so autopopulate bot checks are visible. Returns `(program, args)`
/// per platform vocabulary (`win32`/`darwin`, else `None`). Only the Chrome
/// running the `noteharbor-cdp` profile is targeted — the user's normal
/// Chrome windows are left alone. Failures are ignored by the caller:
/// scraping still succeeds, the window just stays behind.
pub fn scrape_browser_focus_command(platform: &str) -> Option<(String, Vec<String>)> {
    match platform {
        "win32" => Some((
            "powershell".to_owned(),
            vec![
                "-NoProfile".to_owned(),
                "-NonInteractive".to_owned(),
                "-Command".to_owned(),
                "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class NHF { [DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); }'; Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -like '*noteharbor-cdp*' } | ForEach-Object { $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; if ($p -and $p.MainWindowHandle -ne 0) { [NHF]::ShowWindow($p.MainWindowHandle, 9) | Out-Null; [NHF]::SetForegroundWindow($p.MainWindowHandle) | Out-Null } }".to_owned(),
            ],
        )),
        "darwin" => Some((
            "sh".to_owned(),
            vec![
                "-c".to_owned(),
                r#"for pid in $(pgrep -f noteharbor-cdp 2>/dev/null); do osascript -e "tell application \"System Events\" to set frontmost of (first process whose unix id is $pid) to true" >/dev/null 2>&1; done"#
                    .to_owned(),
            ],
        )),
        _ => None,
    }
}

/// Best-effort OS-level Chrome focus so the autopopulate browser window
/// comes forward for bot checks. CDP `Page.bringToFront` only activates the
/// tab inside Chrome; it does not raise the OS window above the Editor.
/// Failures are ignored: scraping still succeeds, the window just stays
/// behind. Win/macOS-only (the shell only launches Chrome there).
async fn focus_scrape_browser_window() {
    let platform = if cfg!(target_os = "windows") {
        "win32"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        return;
    };
    let Some((program, args)) = scrape_browser_focus_command(platform) else {
        return;
    };
    let mut cmd = tokio::process::Command::new(program);
    cmd.args(args);
    // Hide the helper console: without CREATE_NO_WINDOW, spawning
    // powershell.exe flashes a visible prompt on every scrape.
    #[cfg(windows)]
    cmd.creation_flags(0x0800_0000 /* CREATE_NO_WINDOW */);
    let run = cmd.output();
    let _ = tokio::time::timeout(Duration::from_secs(3), run).await;
}

/// Attach-only fetch: connect over CDP (never launch),
/// reuse the last matching tab or open-navigate when `open_if_missing`, then
/// poll until the page carries data the `kind` parser reads (or the budget runs
/// out) and return `page.content()`.
/// Dropping `Browser` disconnects without killing the user's browser —
/// so unlike the launch flow, nothing is closed here.
pub async fn fetch_html(
    url: &str,
    cdp_url: &str,
    kind: ScraperKind,
    open_if_missing: bool,
    navigation_timeout_ms: Option<&Value>,
) -> Result<String, String> {
    if cdp_url.is_empty() {
        return Err("A CDP URL is required".to_owned());
    }
    let navigation_timeout = normalize_navigation_timeout_ms(navigation_timeout_ms);
    let deadline = Instant::now() + Duration::from_millis(navigation_timeout);

    let (mut browser, mut handler) = chromiumoxide::Browser::connect(cdp_url.to_owned())
        .await
        .map_err(|error| format!("{}\n{error}", build_cdp_hint(cdp_url)))?;
    tokio::spawn(async move {
        use futures::StreamExt;
        while handler.next().await.is_some() {}
    });

    // Pick up tabs that were already open before we attached.
    // `browser.pages()` only reports targets the handler has finished
    // attaching, which lags `fetch_targets` (empty when read immediately),
    // so match against the returned `TargetInfo` list instead: top-level
    // `page` targets only — OOPIF `iframe` targets share `type == "page"`
    // but carry `parent_frame_id`.
    let targets = browser
        .fetch_targets()
        .await
        .map_err(|error| error.to_string())?;
    let top_pages: Vec<(TargetId, String)> = targets
        .iter()
        .filter(|target| target.r#type == "page" && target.parent_frame_id.is_none())
        .map(|target| (target.target_id.clone(), target.url.clone()))
        .collect();
    let urls: Vec<String> = top_pages
        .iter()
        .map(|(_, page_url)| page_url.clone())
        .collect();
    match resolve_page_plan(&urls, url, open_if_missing) {
        Ok(PagePlan::Reuse(index)) => {
            let target_id = top_pages
                .get(index)
                .map(|(id, _)| id.clone())
                .ok_or_else(|| "Browser tab vanished.".to_owned())?;
            // Attaching to a pre-existing target can lag `fetch_targets`;
            // poll briefly before giving up on the tab.
            let mut page = None;
            for _ in 0..30 {
                match browser.get_page(target_id.clone()).await {
                    Ok(attached) => {
                        page = Some(attached);
                        break;
                    }
                    Err(_) => tokio::time::sleep(Duration::from_millis(100)).await,
                }
            }
            let page = match page {
                Some(attached) => attached,
                // The tab vanished mid-scrape: open fresh when allowed.
                None if open_if_missing && is_http_url(url) => {
                    return open_fresh_page(&browser, url, kind, navigation_timeout, deadline)
                        .await;
                }
                None => return Err("Browser tab vanished.".to_owned()),
            };
            // Activate the already-open tab (previously missing, so the tab
            // stayed in the background) and raise the Chrome OS window so the
            // user sees the page used for the scrape.
            let _ = page.bring_to_front().await;
            focus_scrape_browser_window().await;
            // The reused tab may still be loading from an earlier action, so
            // wait for its data rather than trusting a fixed delay.
            read_ready_content(&page, kind, ready_budget(deadline)).await
        }
        Ok(PagePlan::OpenNew) => {
            open_fresh_page(&browser, url, kind, navigation_timeout, deadline).await
        }
        Err(error) => Err(error),
    }
}

/// Reads the page until `content_ready` or `budget` runs out. Always returns
/// the last content read, so a page that never becomes parseable still yields
/// what it had (and the route reports empty fields) instead of a fetch error.
async fn read_ready_content(
    page: &chromiumoxide::Page,
    kind: ScraperKind,
    budget: Duration,
) -> Result<String, String> {
    let deadline = Instant::now() + budget;
    loop {
        let html = page.content().await.map_err(|error| error.to_string())?;
        if content_ready(kind, &html) || Instant::now() >= deadline {
            return Ok(html);
        }
        tokio::time::sleep(Duration::from_millis(READY_POLL_INTERVAL_MS)).await;
    }
}

/// Opens a new tab, navigates it to `url`, waits for the page data, and
/// returns `page.content()`. A failed navigation leaves the tab open for the
/// user, and the error propagates — mirroring `openMissingPage`.
async fn open_fresh_page(
    browser: &chromiumoxide::Browser,
    url: &str,
    kind: ScraperKind,
    navigation_timeout: u64,
    deadline: Instant,
) -> Result<String, String> {
    let page = browser
        .new_page("about:blank")
        .await
        .map_err(|error| error.to_string())?;
    page.bring_to_front()
        .await
        .map_err(|error| error.to_string())?;
    // A new tab in an existing window does not raise the OS window
    // above the Editor on its own; focus it for bot checks.
    focus_scrape_browser_window().await;
    let remaining = deadline.saturating_duration_since(Instant::now());
    let navigated = tokio::time::timeout(remaining, page.goto(url.to_owned()))
        .await
        .map_err(|_| {
            format!("Navigation timeout of {navigation_timeout}ms exceeded for {url}")
        });
    match navigated {
        Ok(Ok(_)) => {}
        Ok(Err(error)) => return Err(error.to_string()),
        Err(error) => return Err(error),
    }
    read_ready_content(&page, kind, ready_budget(deadline)).await
}
