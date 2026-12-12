//! CDP and URL helpers plus the pure page-plan (tab reuse) decision.

use std::time::Duration;

use serde_json::Value;

use super::parsers::ScraperKind;

pub const DEFAULT_BROWSER_CDP_URL: &str = "http://localhost:9222";
/// Keep in sync with SCRAPE_NAVIGATION_TIMEOUT_MS in ui-react/src/components/NoteEditForm.jsx.
pub const DEFAULT_NAVIGATION_TIMEOUT_MS: u64 = 45_000;
pub const MIN_NAVIGATION_TIMEOUT_MS: u64 = 5_000;
pub const MAX_NAVIGATION_TIMEOUT_MS: u64 = 120_000;

/// Resolves the browser CDP URL: trimmed env override or
/// the `http://localhost:9222` default.
pub fn browser_cdp_url() -> String {
    let trimmed = std::env::var("NOTE_HARBOR_BROWSER_CDP_URL")
        .map(|raw| raw.trim().to_owned())
        .unwrap_or_default();
    if trimmed.is_empty() {
        DEFAULT_BROWSER_CDP_URL.to_owned()
    } else {
        trimmed
    }
}

/// Normalizes the navigation timeout: `Number(value)`
/// semantics, falling back to 30 s for missing/non-positive/non-finite input
/// and clamping to 5–120 s.
pub fn normalize_navigation_timeout_ms(value: Option<&Value>) -> u64 {
    let parsed = match value {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(true)) => 1.0,
        Some(Value::Bool(false)) => 0.0,
        Some(Value::Number(number)) => number.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(raw)) => {
            let trimmed = raw.trim();
            if trimmed.is_empty() {
                0.0
            } else {
                trimmed.parse::<f64>().unwrap_or(f64::NAN)
            }
        }
        Some(_) => f64::NAN,
    };
    if !parsed.is_finite() || parsed <= 0.0 {
        return DEFAULT_NAVIGATION_TIMEOUT_MS;
    }
    parsed.round().clamp(
        MIN_NAVIGATION_TIMEOUT_MS as f64,
        MAX_NAVIGATION_TIMEOUT_MS as f64,
    ) as u64
}

/// Normalizes a URL: trim, strip `#fragment`, strip
/// one trailing `/`.
pub fn normalize_url(url: &str) -> String {
    let trimmed = url.trim();
    let without_fragment = trimmed.split('#').next().unwrap_or("");
    without_fragment
        .strip_suffix('/')
        .unwrap_or(without_fragment)
        .to_owned()
}

/// Builds the CDP-unreachable hint (joined with single spaces).
pub fn build_cdp_hint(cdp_url: &str) -> String {
    [
        "Unable to reach the configured CDP browser endpoint.",
        &format!(
            "Verify {}/json/version is reachable from the server environment.",
            cdp_url.trim_end_matches('/')
        ),
        "If the server runs in WSL and Chrome runs on Windows, launch Chrome with",
        "--remote-debugging-port=9222 --remote-debugging-address=0.0.0.0 and point",
        "NOTE_HARBOR_BROWSER_CDP_URL at the Windows host IP instead of localhost if needed.",
    ]
    .join(" ")
}

/// Whether the URL uses the `http`/`https` scheme.
pub fn is_http_url(url: &str) -> bool {
    url::Url::parse(url)
        .map(|parsed| parsed.scheme() == "http" || parsed.scheme() == "https")
        .unwrap_or(false)
}

/// Tab URLs as currently open, in order, with `chrome-devtools://` tabs
/// removed — the `realPages` list in `resolveOpenPage`.
pub fn real_page_urls(page_urls: &[String]) -> Vec<String> {
    page_urls
        .iter()
        .filter(|url| !url.starts_with("chrome-devtools://"))
        .cloned()
        .collect()
}

/// Describes the open tabs: `(no open browser tabs)` when empty, else one
/// `- <url>` line per tab (`about:blank` for blank entries).
pub fn describe_open_pages(page_urls: &[String]) -> String {
    if page_urls.is_empty() {
        return "(no open browser tabs)".to_owned();
    }
    page_urls
        .iter()
        .map(|url| format!("- {}", if url.is_empty() { "about:blank" } else { url }))
        .collect::<Vec<_>>()
        .join("\n")
}

/// Finds the matching open tab: last tab whose normalized URL matches,
/// skipping blank, `about:blank`, and `chrome-devtools://` entries.
/// Returns the index into the caller's slice so the caller can reuse the
/// exact tab even when devtools tabs are present.
pub fn find_matching_open_page(page_urls: &[String], normalized_requested: &str) -> Option<usize> {
    page_urls
        .iter()
        .enumerate()
        .filter(|(_, url)| !url.is_empty() && *url != "about:blank")
        .filter(|(_, url)| !url.starts_with("chrome-devtools://"))
        .filter(|(_, url)| normalize_url(url) == normalized_requested)
        .map(|(index, _)| index)
        .next_back()
}

/// Site-specific identity of a grading-company URL: the note the page shows,
/// independent of URL embellishments the site adds or drops (PMG certlookup
/// URLs gain a `/<grade>` segment, e.g. `.../2258889-039` vs
/// `.../2258889-039/25/`). Used as a tab-reuse fallback so autopopulate stops
/// opening a duplicate tab when the stored URL and the open tab differ only
/// by such embellishments. Query strings and fragments never participate.
pub fn canonical_scrape_key(url: &str) -> Option<(ScraperKind, String)> {
    let parsed = url::Url::parse(url.trim()).ok()?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return None;
    }
    let host = parsed.host_str()?.to_lowercase();
    let segments: Vec<String> = parsed
        .path_segments()?
        .filter(|segment| !segment.is_empty())
        .map(|segment| segment.to_lowercase())
        .collect();
    // First non-empty path segment after `marker`.
    let after = |marker: &str| {
        segments
            .iter()
            .position(|segment| segment == marker)
            .and_then(|at| segments.get(at + 1))
            .filter(|segment| !segment.is_empty())
            .cloned()
    };
    if host.contains("pmgnotes.com") {
        return after("certlookup").map(|key| (ScraperKind::Pmg, key));
    }
    if host.contains("pcgs.com") {
        return after("cert").map(|key| (ScraperKind::Pcgs, key));
    }
    if host.contains("tqggrading.com") {
        return after("query").map(|key| (ScraperKind::Tqg, key));
    }
    None
}

/// Fallback tab match: last tab showing the same graded note (per
/// `canonical_scrape_key`), skipping blank, `about:blank`, and
/// `chrome-devtools://` entries. Only consulted when no tab matches the full
/// URL exactly, so a different note never matches.
pub fn find_key_matching_open_page(
    page_urls: &[String],
    key: &(ScraperKind, String),
) -> Option<usize> {
    page_urls
        .iter()
        .enumerate()
        .filter(|(_, url)| !url.is_empty() && *url != "about:blank")
        .filter(|(_, url)| !url.starts_with("chrome-devtools://"))
        .filter(|(_, url)| canonical_scrape_key(url).as_ref() == Some(key))
        .map(|(index, _)| index)
        .next_back()
}

/// Pure half of `resolveOpenPage` (tab reuse vs. open-new vs. refuse),
/// testable without a live browser against a faked tab-URL list.
#[derive(Debug, PartialEq, Eq)]
pub enum PagePlan {
    /// Index into the caller's tab-URL slice (the tab to reuse).
    Reuse(usize),
    OpenNew,
}

pub fn resolve_page_plan(
    page_urls: &[String],
    requested_url: &str,
    open_if_missing: bool,
) -> Result<PagePlan, String> {
    let normalized = normalize_url(requested_url);
    if normalized.is_empty() {
        return Err("No requested URL was provided for open-tab selection.".to_owned());
    }
    if let Some(index) = find_matching_open_page(page_urls, &normalized) {
        return Ok(PagePlan::Reuse(index));
    }
    // Same note, embellished URL (e.g. PMG's appended `/<grade>` segment):
    // reuse the tab instead of piling up a duplicate.
    if let Some(key) = canonical_scrape_key(requested_url) {
        if let Some(index) = find_key_matching_open_page(page_urls, &key) {
            return Ok(PagePlan::Reuse(index));
        }
    }
    if open_if_missing {
        if !is_http_url(requested_url) {
            return Err(format!("Refusing to open a non-web URL: {requested_url}"));
        }
        return Ok(PagePlan::OpenNew);
    }
    let real = real_page_urls(page_urls);
    Err(format!(
        "No open browser tab matches the requested URL.\nRequested: {requested_url}\nOpen tabs:\n{}",
        describe_open_pages(&real)
    ))
}

/// Readiness probe mirroring the shell's `requestJson` check:
/// `GET <cdpUrl>/json/version` with a 1 s
/// timeout; HTTP ≥ 400 counts as unavailable.
pub async fn probe_cdp_version(cdp_url: &str) -> Result<String, String> {
    let endpoint = format!("{}/json/version", cdp_url.trim_end_matches('/'));
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(1))
        .build()
        .map_err(|error| error.to_string())?;
    let response = client
        .get(&endpoint)
        .send()
        .await
        .map_err(|error| error.to_string())?;
    if response.status().as_u16() >= 400 {
        return Err(format!("CDP browser at {cdp_url} is unavailable."));
    }
    response.text().await.map_err(|error| error.to_string())
}
