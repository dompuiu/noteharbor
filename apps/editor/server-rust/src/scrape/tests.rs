use super::*;
use serde_json::{json, Value};
use std::path::Path;
use std::time::{Duration, Instant};

fn note(note_id: i64, catalog: Option<&str>, serial: Option<&str>) -> NoteRef {
    NoteRef {
        id: Some(note_id.to_string()),
        catalog_number: catalog.map(str::to_owned),
        serial: serial.map(str::to_owned),
    }
}

// --- PMG (port of `scrapers.test.js`) ---

#[test]
fn pmg_parses_details_cert_comments_and_both_image_sides() {
    let html = r#"
    <div class="certlookup-wrapper">
      <dl><dt>PMG Cert:</dt><dd>12345</dd></dl>
      <dl><dt>Grade:</dt><dd>65</dd></dl>
    </div>
    <div class="certlookup-images-item">
      <a href="https://images.example.com/full-front.jpg"><img title="Obverse" src="https://images.example.com/thumb-front.jpg" /></a>
    </div>
    <div class="certlookup-images-item">
      <a href="https://images.example.com/full-back.jpg"><img title="Reverse" src="https://images.example.com/thumb-back.jpg" /></a>
    </div>
    <p class="certlookup-disclaimer">Guaranteed genuine.</p>
  "#;
    let page_url = "https://www.pmgnotes.com/cert/12345";
    let parsed = parse_pmg(html, page_url, &note(7, None, None));

    assert_eq!(parsed.cert_number, "12345");
    assert_eq!(parsed.details.get("pmg_cert"), Some(&json!("12345")));
    assert_eq!(parsed.details.get("grade"), Some(&json!("65")));
    assert_eq!(parsed.details.get("source_url"), Some(&json!(page_url)));
    assert_eq!(
        parsed.details.get("page_comments"),
        Some(&json!("Guaranteed genuine."))
    );

    let by_url: std::collections::HashMap<&str, &ScrapedImage> = parsed
        .images
        .iter()
        .map(|image| (image.url.as_str(), image))
        .collect();
    // PMG sides are stored swapped on purpose: Obverse lands on the
    // back slot, Reverse on the front (see `pmg_side`).
    assert_eq!(
        by_url
            .get("https://images.example.com/full-front.jpg")
            .map(|image| (image.side.as_str(), image.variant.as_str())),
        Some(("back", "full"))
    );
    assert_eq!(
        by_url
            .get("https://images.example.com/full-back.jpg")
            .map(|image| (image.side.as_str(), image.variant.as_str())),
        Some(("front", "full"))
    );
    assert_eq!(
        by_url
            .get("https://images.example.com/thumb-front.jpg")
            .map(|image| (image.side.as_str(), image.variant.as_str())),
        Some(("back", "thumbnail"))
    );
    assert_eq!(
        by_url
            .get("https://images.example.com/thumb-back.jpg")
            .map(|image| (image.side.as_str(), image.variant.as_str())),
        Some(("front", "thumbnail"))
    );
}

#[test]
fn pmg_falls_back_to_catalog_number_when_page_has_no_cert() {
    let parsed = parse_pmg(
        "<div></div>",
        "https://x.example/",
        &note(7, Some("P-22"), None),
    );
    assert_eq!(parsed.cert_number, "P-22");
}

// --- PCGS ---

#[test]
fn pcgs_parses_embedded_grade_cert_and_images() {
    let html = r#"
    <html><body>
    <table><tr><td>Region:</td><td>Romania</td></tr></table>
    <script>const data = [{certNo:"999",displayGrade:"65",gradeDesc:"Gem Unc 65",opq:true,population:12,popHigher:3,country:"Romania",denomination:"5 Lei",currencySerialNumber:"A1",currencyDate:"1920",specNo:"S1",displayNoteNo:"N1",catalogNo1:"P-1",catalog1LongDesc:"Pick",banknoteDetails:"crisp",isNFCSecure:false,images:[{showThumbnail:true,label:"Obverse",downloadUrl:"https:\/\/i.example\/f.jpg",thumbnailUrl:"https:\/\/i.example\/t.jpg",popupUrl:"https:\/\/i.example\/p.jpg"}]}]; Promise.all([])</script>
    </body></html>
  "#;
    let page_url = "https://www.pcgs.com/banknotes/cert/999";
    let parsed = parse_pcgs(html, page_url, &note(9, None, None));

    assert_eq!(parsed.cert_number, "999");
    assert_eq!(parsed.details.get("grade"), Some(&json!("65 PPQ")));
    assert_eq!(parsed.details.get("serial_number"), Some(&json!("A1")));
    assert_eq!(parsed.details.get("country"), Some(&json!("Romania")));
    assert_eq!(parsed.details.get("source_url"), Some(&json!(page_url)));

    let by_url: std::collections::HashMap<&str, &ScrapedImage> = parsed
        .images
        .iter()
        .map(|image| (image.url.as_str(), image))
        .collect();
    let full = by_url.get("https://i.example/p.jpg").expect("full image");
    // Obverse is the front face.
    assert_eq!(full.side, "front");
    assert_eq!(full.variant, "full");
    let thumbnail = by_url.get("https://i.example/t.jpg").expect("thumbnail");
    assert_eq!(thumbnail.side, "front");
    assert_eq!(thumbnail.variant, "thumbnail");
}

// --- TQG ---

#[test]
fn tqg_parses_query_table_and_resolves_images_against_page() {
    let html = r#"
    <div class="query_wrap">
      <table>
        <tr><td>Grade:</td><td>66</td></tr>
        <tr><td>Serial:</td><td>X9</td></tr>
      </table>
      <div class="thumbs"><img src="/img/front.jpg" /><img src="/img/back.jpg" /></div>
    </div>
  "#;
    let page_url = "https://tqggrading.com/query/ABC123";
    let parsed = parse_tqg(html, page_url, &note(3, None, None));

    assert_eq!(parsed.cert_number, "ABC123");
    assert_eq!(parsed.details.get("grade"), Some(&json!("66")));
    assert_eq!(parsed.details.get("serial"), Some(&json!("X9")));
    assert_eq!(parsed.details.get("source_url"), Some(&json!(page_url)));
    assert_eq!(
        parsed.images,
        vec![
            ScrapedImage {
                side: "front".to_owned(),
                variant: "full".to_owned(),
                url: "https://tqggrading.com/img/front.jpg".to_owned(),
            },
            ScrapedImage {
                side: "back".to_owned(),
                variant: "full".to_owned(),
                url: "https://tqggrading.com/img/back.jpg".to_owned(),
            },
        ]
    );
}

#[test]
fn tqg_falls_back_to_serial_when_url_has_no_query_folder() {
    let parsed = parse_tqg(
        r#"<div class="query_wrap"></div>"#,
        "https://x.example/",
        &note(3, None, Some("S-1")),
    );
    assert_eq!(parsed.cert_number, "S-1");
}

// --- Selection (port of `scrape.test.js`) ---

#[test]
fn pmg_url_selects_pmg() {
    assert_eq!(
        scraper_for_note("https://www.pmgnotes.com/cert/123", ""),
        Some(ScraperKind::Pmg)
    );
}

#[test]
fn pmg_company_selects_pmg_without_url_match() {
    assert_eq!(
        scraper_for_note("https://example.com/x", "PMG"),
        Some(ScraperKind::Pmg)
    );
}

#[test]
fn pcgs_cert_url_selects_pcgs() {
    assert_eq!(
        scraper_for_note("https://www.pcgs.com/banknotes/cert/123", ""),
        Some(ScraperKind::Pcgs)
    );
}

#[test]
fn tqg_url_or_company_selects_tqg() {
    assert_eq!(
        scraper_for_note("https://tqggrading.com/query/abc", ""),
        Some(ScraperKind::Tqg)
    );
    assert_eq!(
        scraper_for_note("https://example.com/x", "tqg"),
        Some(ScraperKind::Tqg)
    );
}

#[test]
fn unknown_site_selects_no_scraper() {
    assert_eq!(scraper_for_note("https://example.com/cert/1", ""), None);
    assert_eq!(scraper_for_note("", ""), None);
}

// --- Timeout + URL helpers ---

#[test]
fn navigation_timeout_falls_back_for_missing_or_invalid_values() {
    assert_eq!(normalize_navigation_timeout_ms(None), 45_000);
    assert_eq!(normalize_navigation_timeout_ms(Some(&Value::Null)), 45_000);
    assert_eq!(
        normalize_navigation_timeout_ms(Some(&json!("nope"))),
        45_000
    );
    assert_eq!(normalize_navigation_timeout_ms(Some(&json!(0))), 45_000);
    assert_eq!(normalize_navigation_timeout_ms(Some(&json!(-10))), 45_000);
}

#[test]
fn content_ready_waits_for_the_marker_each_site_parses() {
    assert!(content_ready(
        ScraperKind::Pmg,
        r#"<div class="certlookup-wrapper"><dl><dt>Grade:</dt><dd>65</dd></dl></div>"#
    ));
    assert!(content_ready(
        ScraperKind::Pcgs,
        r#"<script>const data = [{certNo:"999"}]; Promise.all([])</script>"#
    ));
    assert!(content_ready(
        ScraperKind::Tqg,
        r#"<div class="query_wrap"><table></table></div>"#
    ));
    // A shell page before the data lands is not ready.
    assert!(!content_ready(
        ScraperKind::Pmg,
        "<html><body></body></html>"
    ));
    assert!(!content_ready(
        ScraperKind::Pcgs,
        "<html><body></body></html>"
    ));
    assert!(!content_ready(
        ScraperKind::Tqg,
        "<html><body></body></html>"
    ));
    // Another site's marker never satisfies this site.
    assert!(!content_ready(
        ScraperKind::Pmg,
        r#"<div class="query_wrap"></div>"#
    ));
}

#[test]
fn readiness_budget_is_capped_and_never_negative() {
    let far_deadline = Instant::now() + Duration::from_secs(60);
    assert_eq!(
        ready_budget(far_deadline),
        Duration::from_millis(READY_TIMEOUT_MS)
    );
    let spent = Instant::now() - Duration::from_secs(1);
    assert_eq!(ready_budget(spent), Duration::ZERO);
}

#[test]
fn navigation_timeout_clamps_to_allowed_range() {
    assert_eq!(normalize_navigation_timeout_ms(Some(&json!(1000))), 5_000);
    assert_eq!(
        normalize_navigation_timeout_ms(Some(&json!(90_000))),
        90_000
    );
    assert_eq!(
        normalize_navigation_timeout_ms(Some(&json!(999_999))),
        120_000
    );
    assert_eq!(
        normalize_navigation_timeout_ms(Some(&json!("45000"))),
        45_000
    );
}

fn pages(urls: &[&str]) -> Vec<String> {
    urls.iter().map(|url| url.to_string()).collect()
}

#[test]
fn reuses_matching_tab_ignoring_hash_and_trailing_slash() {
    let tabs = pages(&["about:blank", "https://www.pmgnotes.com/certlookup/12345/"]);
    let plan = resolve_page_plan(
        &tabs,
        "https://www.pmgnotes.com/certlookup/12345#details",
        false,
    )
    .expect("matches");
    assert_eq!(plan, PagePlan::Reuse(1));
}

#[test]
fn ignores_chrome_devtools_tabs() {
    let tabs = pages(&[
        "chrome-devtools://devtools/bundled/inspector.html",
        "https://www.pcgs.com/banknotes/cert/456",
    ]);
    let error = resolve_page_plan(
        &tabs,
        "chrome-devtools://devtools/bundled/inspector.html",
        false,
    )
    .expect_err("no match");
    assert!(
        error.contains("No open browser tab matches the requested URL"),
        "{error}"
    );
}

#[test]
fn throws_when_no_tab_matches_and_open_if_missing_is_false() {
    let tabs = pages(&["https://www.pmgnotes.com/certlookup/1"]);
    let error = resolve_page_plan(&tabs, "https://www.pmgnotes.com/certlookup/999", false)
        .expect_err("no match");
    assert!(
        error.contains("No open browser tab matches the requested URL"),
        "{error}"
    );
}

#[test]
fn opens_new_tab_when_open_if_missing_is_true() {
    let tabs = pages(&["https://www.pmgnotes.com/certlookup/1"]);
    assert_eq!(
        resolve_page_plan(&tabs, "https://www.pmgnotes.com/certlookup/999", true),
        Ok(PagePlan::OpenNew)
    );
}

#[test]
fn still_reuses_matching_tab_when_open_if_missing_is_true() {
    let tabs = pages(&["https://www.pmgnotes.com/certlookup/999"]);
    assert_eq!(
        resolve_page_plan(&tabs, "https://www.pmgnotes.com/certlookup/999", true),
        Ok(PagePlan::Reuse(0))
    );
}

#[test]
fn reuses_original_tab_index_when_devtools_tabs_precede_match() {
    // Regression: the reuse index must address the caller's tab list, not
    // the devtools-filtered list, or the scrape reads the wrong tab.
    let tabs = pages(&[
        "chrome-devtools://devtools/bundled/inspector.html",
        "https://www.pmgnotes.com/certlookup/1",
        "https://www.pmgnotes.com/certlookup/999",
    ]);
    assert_eq!(
        resolve_page_plan(&tabs, "https://www.pmgnotes.com/certlookup/999", true),
        Ok(PagePlan::Reuse(2))
    );
}

#[test]
fn canonical_key_ignores_pmg_grade_suffix_query_and_case() {
    assert_eq!(
        canonical_scrape_key("https://www.pmgnotes.com/certlookup/2258889-039/25/"),
        Some((ScraperKind::Pmg, "2258889-039".to_owned()))
    );
    assert_eq!(
        canonical_scrape_key("https://www.pmgnotes.com/certlookup/2258889-039/?x=1#y"),
        Some((ScraperKind::Pmg, "2258889-039".to_owned()))
    );
    assert_eq!(
        canonical_scrape_key("https://www.pcgs.com/banknotes/cert/999?foo=bar"),
        Some((ScraperKind::Pcgs, "999".to_owned()))
    );
    assert_eq!(
        canonical_scrape_key("https://tqggrading.com/query/ABC123/"),
        Some((ScraperKind::Tqg, "abc123".to_owned()))
    );
    assert_eq!(canonical_scrape_key("https://example.com/cert/1"), None);
    assert_eq!(
        canonical_scrape_key("https://www.pmgnotes.com/certlookup/"),
        None
    );
    assert_eq!(canonical_scrape_key("file:///etc/passwd"), None);
}

#[test]
fn reuses_same_note_tab_when_grade_suffix_differs() {
    let tabs = pages(&["https://www.pmgnotes.com/certlookup/2258889-039/25/"]);
    assert_eq!(
        resolve_page_plan(
            &tabs,
            "https://www.pmgnotes.com/certlookup/2258889-039/",
            true
        ),
        Ok(PagePlan::Reuse(0))
    );
    // And the reverse direction: stored URL has the suffix, tab does not.
    let tabs = pages(&["https://www.pmgnotes.com/certlookup/2258889-039/"]);
    assert_eq!(
        resolve_page_plan(
            &tabs,
            "https://www.pmgnotes.com/certlookup/2258889-039/25/",
            true
        ),
        Ok(PagePlan::Reuse(0))
    );
}

#[test]
fn different_notes_never_key_match() {
    let tabs = pages(&["https://www.pmgnotes.com/certlookup/111/25/"]);
    assert_eq!(
        resolve_page_plan(&tabs, "https://www.pmgnotes.com/certlookup/222", true),
        Ok(PagePlan::OpenNew)
    );
    // Different sites sharing an id segment are different notes.
    let tabs = pages(&["https://tqggrading.com/query/999"]);
    assert_eq!(
        resolve_page_plan(&tabs, "https://www.pcgs.com/banknotes/cert/999", true),
        Ok(PagePlan::OpenNew)
    );
}

#[test]
fn refuses_to_open_non_web_url() {
    let error = resolve_page_plan(&pages(&[]), "file:///etc/passwd", true).expect_err("refused");
    assert!(error.contains("Refusing to open a non-web URL"), "{error}");
}

#[test]
fn rejects_missing_requested_url() {
    let error = resolve_page_plan(&pages(&[]), "  ", false).expect_err("rejected");
    assert!(error.contains("No requested URL was provided"), "{error}");
}

#[test]
fn focus_command_targets_only_the_scrape_browser_profile() {
    let (program, args) = scrape_browser_focus_command("win32").expect("windows focus");
    assert_eq!(program, "powershell");
    let script = args.last().expect("script arg");
    assert!(
        script.contains("noteharbor-cdp"),
        "must scope to the scrape profile: {script}"
    );
    assert!(
        !script.contains("Get-Process chrome -ErrorAction"),
        "must not raise every Chrome window: {script}"
    );
    let (program, args) = scrape_browser_focus_command("darwin").expect("mac focus");
    assert_eq!(program, "sh");
    assert!(
        args.iter().any(|arg| arg.contains("noteharbor-cdp")),
        "must scope to the scrape profile: {args:?}"
    );
    assert_eq!(scrape_browser_focus_command("linux"), None);
    let (program, args) = focus_command_for("linux", true).expect("wsl focus");
    assert_eq!(program, "powershell.exe");
    assert!(args
        .last()
        .is_some_and(|arg| arg.contains("noteharbor-cdp")));
}

fn exists_set<'a>(paths: &'a [&str]) -> impl Fn(&str) -> bool + 'a {
    let set: std::collections::HashSet<String> =
        paths.iter().map(|path| path.to_string()).collect();
    move |path| set.contains(path)
}

#[test]
fn cdp_port_parses_or_defaults() {
    assert_eq!(chrome_cdp_port("http://127.0.0.1:9222"), 9222);
    assert_eq!(chrome_cdp_port("http://localhost:9333"), 9333);
    assert_eq!(chrome_cdp_port("http://localhost"), DEFAULT_CHROME_CDP_PORT);
    assert_eq!(chrome_cdp_port("not a url"), DEFAULT_CHROME_CDP_PORT);
}

#[test]
fn platform_support_includes_linux() {
    assert!(is_scrape_browser_supported("win32"));
    assert!(is_scrape_browser_supported("darwin"));
    assert!(is_scrape_browser_supported("linux"));
    assert!(!is_scrape_browser_supported("windows"));
    assert!(!is_scrape_browser_supported("freebsd"));
    assert_eq!(
        ScrapeBrowserStatus::unsupported().error.as_deref(),
        Some(UNSUPPORTED_PLATFORM_MESSAGE)
    );
}

#[test]
fn candidate_paths_cover_linux_and_wsl_windows_chrome() {
    let linux = chrome_candidate_paths("linux", None, false);
    assert!(linux.iter().any(|path| path == "/usr/bin/google-chrome"));
    assert!(linux.iter().any(|path| path == "/usr/bin/chromium"));
    assert!(linux.iter().any(|path| path == "/usr/bin/chromium-browser"));
    assert!(!linux.iter().any(|path| path.ends_with(".exe")));
    let wsl = chrome_candidate_paths("linux", None, true);
    assert!(wsl
        .iter()
        .any(|path| path == "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"));
    let win = chrome_candidate_paths("win32", None, false);
    assert!(win.iter().any(|path| path.contains("Program Files (x86)")));
    let mac = chrome_candidate_paths("darwin", Some("/Users/a"), false);
    assert_eq!(mac.len(), 2);
    assert!(mac[1].starts_with("/Users/a/Applications"));
    assert_eq!(
        chrome_candidate_paths("freebsd", None, false),
        Vec::<String>::new()
    );
}

#[test]
fn resolve_prefers_candidates_then_configured() {
    let candidates = vec!["/a/chrome".to_owned(), "/b/chrome".to_owned()];
    let exists = exists_set(&["/b/chrome", "/custom/chrome"]);
    assert_eq!(
        resolve_chrome_executable_path(&candidates, Some("/custom/chrome"), &exists),
        Ok("/b/chrome".to_owned())
    );
    let exists = exists_set(&["/custom/chrome"]);
    assert_eq!(
        resolve_chrome_executable_path(&candidates, Some("/custom/chrome"), &exists),
        Ok("/custom/chrome".to_owned())
    );
}

#[test]
fn resolve_error_lists_checked_and_hint() {
    let candidates = vec!["/a/chrome".to_owned()];
    let exists = exists_set(&[]);
    let error = resolve_chrome_executable_path(&candidates, None, &exists).expect_err("missing");
    assert!(error.contains("Chrome could not be found."));
    assert!(error.contains("- /a/chrome"));
    assert!(error.contains("NOTE_HARBOR_CHROME_PATH"));
}

#[test]
fn launch_args_mirror_detached_chrome_flags() {
    let args = chrome_launch_args(9222, DEFAULT_CHROME_CDP_ADDRESS, Path::new("/tmp/x"));
    assert_eq!(
        args,
        vec![
            "--remote-debugging-port=9222".to_owned(),
            "--remote-debugging-address=127.0.0.1".to_owned(),
            "--user-data-dir=/tmp/x".to_owned(),
        ]
    );
}

#[test]
fn launch_spec_uses_windows_profile_for_wsl_chrome() {
    let exists = exists_set(&["/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"]);
    let spec = resolve_chrome_launch_spec(
        "linux",
        true,
        None,
        None,
        "http://localhost:9333",
        Path::new("/tmp"),
        &exists,
    )
    .expect("spec");
    assert!(spec.windows_executable_on_linux);
    assert_eq!(
        spec.args,
        vec![
            "--remote-debugging-port=9333".to_owned(),
            "--remote-debugging-address=0.0.0.0".to_owned(),
            format!("--user-data-dir={WSL_CHROME_USER_DATA_DIR}"),
        ]
    );
    assert_eq!(
        windows_path_to_wsl(&spec.user_data_dir.to_string_lossy()),
        Some("/mnt/c/temp/noteharbor-cdp".to_owned())
    );
}

#[test]
fn launch_spec_uses_linux_profile_for_native_chrome() {
    let exists = exists_set(&["/usr/bin/chromium"]);
    let spec = resolve_chrome_launch_spec(
        "linux",
        false,
        None,
        Some("/usr/bin/chromium"),
        "http://localhost:9222",
        Path::new("/tmp"),
        &exists,
    )
    .expect("spec");
    assert!(!spec.windows_executable_on_linux);
    assert_eq!(spec.user_data_dir, Path::new("/tmp").join("noteharbor-cdp"));
    assert!(spec
        .args
        .iter()
        .any(|arg| arg == "--remote-debugging-address=127.0.0.1"));
    let missing = resolve_chrome_launch_spec(
        "linux",
        false,
        None,
        None,
        "http://localhost:9222",
        Path::new("/tmp"),
        &exists_set(&[]),
    )
    .expect_err("missing");
    assert!(missing.contains("Chrome could not be found."));
}

#[test]
fn wsl_detection_and_path_translation() {
    assert!(running_in_wsl_from(Some("Ubuntu"), None));
    assert!(running_in_wsl_from(
        None,
        Some("Linux version ... Microsoft ...")
    ));
    assert!(!running_in_wsl_from(Some("  "), Some("Linux version ...")));
    assert!(!running_in_wsl_from(None, None));
    assert_eq!(
        windows_path_to_wsl(r"D:\Profiles\noteharbor-cdp"),
        Some("/mnt/d/Profiles/noteharbor-cdp".to_owned())
    );
    assert_eq!(windows_path_to_wsl("/tmp/x"), None);
    assert_eq!(windows_path_to_wsl("C:"), None);
    assert!(is_windows_chrome_from_wsl("/mnt/c/Chrome.exe", "linux"));
    assert!(!is_windows_chrome_from_wsl("/usr/bin/chromium", "linux"));
    assert!(!is_windows_chrome_from_wsl("C:\\Chrome.exe", "win32"));
}

#[cfg(unix)]
#[test]
fn detached_spawn_reports_success_and_failure() {
    assert!(spawn_detached("/bin/true", &[]).is_ok());
    let error = spawn_detached("/definitely/missing-browser", &[]).expect_err("missing");
    assert!(!error.is_empty());
}

#[tokio::test]
async fn status_probes_the_given_cdp_endpoint() {
    let status = super::launcher::scrape_browser_status_for("http://127.0.0.1:1").await;
    assert!(status.supported);
    assert!(!status.available);
    assert_eq!(status.error, None);
}

#[test]
fn cdp_hint_points_at_json_version() {
    let hint = build_cdp_hint("http://localhost:9222/");
    assert!(
        hint.contains("http://localhost:9222/json/version"),
        "{hint}"
    );
    assert!(hint.contains("NOTE_HARBOR_BROWSER_CDP_URL"), "{hint}");
}

#[test]
fn runtime_platform_helpers_are_callable() {
    let platform = current_platform();
    assert!(!platform.is_empty());
    let _in_wsl = running_in_wsl();
    let _home = home_dir();
    let _runtime_focus = scrape_browser_focus_command_for_runtime();
    let _ = super::launcher::resolve_launch_spec_for_runtime("http://localhost:9222");
}

#[test]
fn resolve_error_lists_configured_path_when_missing() {
    let exists = exists_set(&[]);
    let error = resolve_chrome_executable_path(&[], Some("/configured/chrome"), &exists)
        .expect_err("missing");
    assert!(error.contains("/configured/chrome (NOTE_HARBOR_CHROME_PATH)"));
}

#[test]
fn darwin_candidates_without_home_use_system_chrome_only() {
    let candidates = chrome_candidate_paths("darwin", None, false);
    assert_eq!(
        candidates,
        vec!["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome".to_owned()]
    );
}

#[test]
fn prepare_user_data_dir_handles_native_and_wsl_specs() {
    let dir = tempfile::tempdir().expect("tempdir");
    let native = ChromeLaunchSpec {
        executable: "/usr/bin/chromium".to_owned(),
        args: Vec::new(),
        user_data_dir: dir.path().join("profile"),
        windows_executable_on_linux: false,
    };
    super::launcher::prepare_user_data_dir(&native).expect("native profile");
    assert!(native.user_data_dir.is_dir());

    let windows = ChromeLaunchSpec {
        executable: "/mnt/c/chrome.exe".to_owned(),
        args: Vec::new(),
        user_data_dir: Path::new(r"Z:\missing\profile").to_path_buf(),
        windows_executable_on_linux: true,
    };
    super::launcher::prepare_user_data_dir(&windows).expect("windows profile best effort");
}

#[tokio::test]
async fn launch_reports_spec_and_spawn_errors() {
    let error = super::launcher::launch_scrape_browser_with(
        "http://127.0.0.1:1",
        Err("no chrome".to_owned()),
        false,
    )
    .await;
    assert!(error.supported);
    assert!(!error.available);
    assert_eq!(error.error.as_deref(), Some("no chrome"));

    let dir = tempfile::tempdir().expect("tempdir");
    let missing = ChromeLaunchSpec {
        executable: "/definitely/missing-browser".to_owned(),
        args: Vec::new(),
        user_data_dir: dir.path().join("profile"),
        windows_executable_on_linux: false,
    };
    let error =
        super::launcher::launch_scrape_browser_with("http://127.0.0.1:1", Ok(missing), false).await;
    assert!(error.error.is_some());
}

#[cfg(unix)]
#[tokio::test]
async fn launch_success_spawns_and_reports_availability() {
    let dir = tempfile::tempdir().expect("tempdir");
    let spec = ChromeLaunchSpec {
        executable: "/bin/true".to_owned(),
        args: Vec::new(),
        user_data_dir: dir.path().join("profile"),
        windows_executable_on_linux: false,
    };
    let status =
        super::launcher::launch_scrape_browser_with("http://127.0.0.1:1", Ok(spec), false).await;
    assert!(status.supported);
    assert!(!status.available);
    assert_eq!(status.error, None);
}

#[tokio::test]
async fn open_reports_launching_flag_and_launch_results() {
    let launching = &super::launcher::SCRAPE_LAUNCHING;
    launching.store(true, std::sync::atomic::Ordering::SeqCst);
    let busy = super::launcher::open_scrape_browser_with(
        "http://127.0.0.1:1",
        || Err("unused".to_owned()),
        false,
    )
    .await;
    assert!(busy.launching);
    launching.store(false, std::sync::atomic::Ordering::SeqCst);

    let failed = super::launcher::open_scrape_browser_with(
        "http://127.0.0.1:1",
        || Err("no chrome".to_owned()),
        false,
    )
    .await;
    assert_eq!(failed.error.as_deref(), Some("no chrome"));
    assert!(!launching.load(std::sync::atomic::Ordering::SeqCst));

    #[cfg(unix)]
    {
        let dir = tempfile::tempdir().expect("tempdir");
        let spec = ChromeLaunchSpec {
            executable: "/bin/true".to_owned(),
            args: Vec::new(),
            user_data_dir: dir.path().join("profile"),
            windows_executable_on_linux: false,
        };
        let launched = super::launcher::open_scrape_browser_with(
            "http://127.0.0.1:1",
            move || Ok(spec),
            false,
        )
        .await;
        assert!(launched.supported);
        assert_eq!(launched.error, None);
    }
}

#[test]
fn preview_json_serializes_all_supported_scrapers() {
    let cases = [
        (
            ScraperKind::Pmg,
            r#"<div class="certlookup-wrapper"><dl><dt>Grade:</dt><dd>65</dd></dl></div>
               <div class="certlookup-images-item"><img src="https://img.example/front.jpg" /></div>"#,
            "https://www.pmgnotes.com/cert/1",
        ),
        (
            ScraperKind::Pcgs,
            r#"<script>const data = [{certNo:"9",displayGrade:"65"}];</script>"#,
            "https://www.pcgs.com/banknotes/cert/9",
        ),
        (
            ScraperKind::Tqg,
            r#"<div class="query_wrap"><table><tr><td>Grade:</td><td>66</td></tr></table></div>"#,
            "https://tqggrading.com/query/ABC",
        ),
    ];
    for (kind, html, url) in cases {
        let payload = super::http::preview_json(html, url, kind);
        assert!(payload["scraped_data"].is_object());
        assert!(payload["images"].is_array());
    }
}

#[test]
fn preview_error_status_maps_no_scraper_to_bad_request() {
    assert_eq!(
        super::http::preview_error_status(NO_SCRAPER_MESSAGE),
        axum::http::StatusCode::BAD_REQUEST
    );
    assert_eq!(
        super::http::preview_error_status("other"),
        axum::http::StatusCode::INTERNAL_SERVER_ERROR
    );
}
