use super::*;
use serde_json::{json, Value};

fn env_lock() -> std::sync::MutexGuard<'static, ()> {
    crate::TEST_ENV_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn pages(urls: &[&str]) -> Vec<String> {
    urls.iter().map(|url| url.to_string()).collect()
}

#[test]
fn normalize_label_collapses_runs_and_strips_edges() {
    assert_eq!(normalize_label("  PMG Cert: "), "pmg_cert");
    assert_eq!(normalize_label("Grade (Obverse)"), "grade_obverse");
    assert_eq!(normalize_label("___"), "");
    assert_eq!(normalize_label("Café"), "caf");
    assert_eq!(normalize_label("a---b"), "a_b");
}

#[test]
fn normalize_url_trims_fragments_and_one_trailing_slash() {
    assert_eq!(
        normalize_url("  https://x.example/a/#b  "),
        "https://x.example/a"
    );
    assert_eq!(
        normalize_url("https://x.example/a//"),
        "https://x.example/a/"
    );
    assert_eq!(normalize_url(""), "");
}

#[test]
fn http_url_rejects_other_schemes_and_garbage() {
    assert!(is_http_url("http://x.example"));
    assert!(is_http_url("https://x.example"));
    assert!(!is_http_url("ftp://x.example"));
    assert!(!is_http_url("not a url"));
}

#[test]
fn tab_helpers_describe_and_filter() {
    assert_eq!(describe_open_pages(&[]), "(no open browser tabs)");
    assert_eq!(
        describe_open_pages(&pages(&["", "https://x.example/"])),
        "- about:blank\n- https://x.example/"
    );
    assert_eq!(
        real_page_urls(&pages(&[
            "chrome-devtools://devtools/x",
            "https://x.example/",
        ])),
        pages(&["https://x.example/"])
    );
}

#[test]
fn matching_tab_returns_the_last_and_skips_blank_ones() {
    let tabs = pages(&[
        "https://x.example/a",
        "",
        "about:blank",
        "chrome-devtools://devtools/x",
        "https://x.example/a/#frag",
    ]);
    assert_eq!(
        find_matching_open_page(&tabs, "https://x.example/a"),
        Some(4)
    );
    assert_eq!(find_matching_open_page(&tabs, "https://x.example/b"), None);
}

#[test]
fn key_matching_tab_skips_blank_and_devtools() {
    let key = (ScraperKind::Pmg, "123".to_owned());
    let tabs = pages(&[
        "about:blank",
        "chrome-devtools://devtools/x",
        "https://www.pmgnotes.com/certlookup/123/",
        "https://www.pmgnotes.com/certlookup/123/65/",
    ]);
    assert_eq!(find_key_matching_open_page(&tabs, &key), Some(3));
    let other = (ScraperKind::Pmg, "999".to_owned());
    assert_eq!(find_key_matching_open_page(&tabs, &other), None);
}

#[test]
fn navigation_timeout_reads_every_value_shape() {
    assert_eq!(normalize_navigation_timeout_ms(Some(&json!(true))), 5_000);
    assert_eq!(normalize_navigation_timeout_ms(Some(&json!(false))), 45_000);
    assert_eq!(normalize_navigation_timeout_ms(Some(&json!(""))), 45_000);
    assert_eq!(
        normalize_navigation_timeout_ms(Some(&json!(45_000.4))),
        45_000
    );
    assert_eq!(
        normalize_navigation_timeout_ms(Some(&json!({"ms": 1}))),
        45_000
    );
}

#[test]
fn cdp_url_uses_override_and_falls_back_when_blank() {
    let _env = env_lock();
    std::env::set_var("NOTE_HARBOR_BROWSER_CDP_URL", " http://windows:9222 ");
    assert_eq!(browser_cdp_url(), "http://windows:9222");
    std::env::set_var("NOTE_HARBOR_BROWSER_CDP_URL", "   ");
    assert_eq!(browser_cdp_url(), DEFAULT_BROWSER_CDP_URL);
    std::env::remove_var("NOTE_HARBOR_BROWSER_CDP_URL");
    assert_eq!(browser_cdp_url(), DEFAULT_BROWSER_CDP_URL);
}

fn serve_once(status: &str, body: &str) -> (String, std::thread::JoinHandle<()>) {
    use std::io::{Read, Write};
    use std::net::TcpListener;

    let listener = TcpListener::bind(("127.0.0.1", 0)).expect("test port binds");
    let address = listener.local_addr().expect("test address");
    let status = status.to_owned();
    let body = body.to_owned();
    let handle = std::thread::spawn(move || {
        if let Ok((mut stream, _)) = listener.accept() {
            let mut buffer = [0_u8; 1024];
            let _ = stream.read(&mut buffer);
            let response = format!(
                "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = stream.write_all(response.as_bytes());
        }
    });
    (format!("http://{address}"), handle)
}

#[tokio::test]
async fn probe_reads_the_version_and_reports_failures() {
    std::env::set_var("NO_PROXY", "127.0.0.1,localhost");
    std::env::set_var("no_proxy", "127.0.0.1,localhost");

    let (cdp, served) = serve_once("200 OK", r#"{"Browser":"Chrome/1"}"#);
    assert_eq!(
        probe_cdp_version(&cdp).await.unwrap(),
        r#"{"Browser":"Chrome/1"}"#
    );
    served.join().expect("server thread");

    let (cdp, served) = serve_once("503 Service Unavailable", "down");
    let error = probe_cdp_version(&cdp).await.expect_err("http error");
    assert!(error.contains("is unavailable"), "{error}");
    served.join().expect("server thread");

    let listener = std::net::TcpListener::bind(("127.0.0.1", 0)).expect("port binds");
    let address = listener.local_addr().expect("address");
    drop(listener);
    assert!(probe_cdp_version(&format!("http://{address}"))
        .await
        .is_err());

    std::env::remove_var("NO_PROXY");
    std::env::remove_var("no_proxy");
}

#[tokio::test]
async fn open_browser_reports_existing_cdp_without_launching() {
    std::env::set_var("NO_PROXY", "127.0.0.1,localhost");
    std::env::set_var("no_proxy", "127.0.0.1,localhost");

    let (cdp, served) = serve_once("200 OK", r#"{"Browser":"Chrome/1"}"#);
    let status = super::launcher::open_scrape_browser_for(&cdp).await;
    assert!(status.supported);
    assert!(status.available);
    assert!(!status.launching);
    assert_eq!(status.error, None);
    served.join().expect("server thread");

    std::env::remove_var("NO_PROXY");
    std::env::remove_var("no_proxy");
}

// --- Parser edge cases ---

#[test]
fn pmg_skips_empty_entries_and_falls_back_to_the_note_id() {
    let html = r#"
            <div class="certlookup-wrapper">
              <dl><dt></dt><dd>ignored</dd></dl>
              <dl><dt>Grade:</dt><dd>   </dd></dl>
              <dl><dt>Grade:</dt><dd>66</dd></dl>
            </div>
            <div class="certlookup-images-item">
              <a href="http://["><img title="Other" src="/rel.jpg" /></a>
            </div>"#;
    let note = NoteRef {
        id: Some("42".to_owned()),
        ..NoteRef::default()
    };
    let parsed = parse_pmg(html, "https://www.pmgnotes.com/certlookup/1", &note);
    assert_eq!(parsed.cert_number, "42");
    assert_eq!(parsed.details.get("grade"), Some(&json!("66")));
    assert_eq!(parsed.details.get("page_comments"), Some(&Value::Null));
    assert_eq!(parsed.images.len(), 1);
    assert_eq!(parsed.images[0].variant, "thumbnail");
    assert_eq!(parsed.images[0].side, "back");
}

#[test]
fn pmg_skips_images_without_usable_links() {
    let html = r#"<div class="certlookup-images-item"><img /></div>"#;
    let parsed = parse_pmg(
        html,
        "https://www.pmgnotes.com/certlookup/1",
        &NoteRef::default(),
    );
    assert_eq!(parsed.cert_number, "");
    assert!(parsed.images.is_empty());
}

#[test]
fn pcgs_without_embedded_data_reads_the_table() {
    let html = r#"
          <table>
            <tr><td>Region:</td><td>Romania</td></tr>
            <tr><td>Grade:</td><td>63</td></tr>
            <tr><td>Details:</td><td>Crisp</td></tr>
            <tr><td>Cert:</td><td>777</td></tr>
            <tr><td>Serial Number:</td><td>A9</td></tr>
            <tr><td>Date:</td><td>1920</td></tr>
            <tr><td>Denomination:</td><td>5 Lei</td></tr>
            <tr><td>Catalog:</td><td>P-9</td></tr>
            <tr><td>Security:</td><td>Thread</td></tr>
            <tr><td>Population:</td><td>12.5</td></tr>
            <tr><td>Pop Higher:</td><td>0</td></tr>
            <tr><td>Only one cell</td></tr>
          </table>"#;
    let parsed = parse_pcgs(
        html,
        "https://www.pcgs.com/banknotes/cert/777",
        &NoteRef::default(),
    );
    assert_eq!(parsed.cert_number, "777");
    assert_eq!(parsed.details.get("cert_no"), Some(&json!("777")));
    assert_eq!(parsed.details.get("display_note_no"), Some(&Value::Null));
    assert_eq!(parsed.details.get("serial_number"), Some(&json!("A9")));
    assert_eq!(parsed.details.get("date"), Some(&json!("1920")));
    assert_eq!(parsed.details.get("denomination"), Some(&json!("5 Lei")));
    assert_eq!(parsed.details.get("catalog_label"), Some(&json!("Catalog")));
    assert_eq!(parsed.details.get("catalog_number"), Some(&json!("P-9")));
    assert_eq!(parsed.details.get("country"), Some(&json!("Romania")));
    assert_eq!(parsed.details.get("region"), Some(&json!("Romania")));
    assert_eq!(parsed.details.get("display_grade"), Some(&Value::Null));
    assert_eq!(parsed.details.get("grade_desc"), Some(&json!("63")));
    assert_eq!(parsed.details.get("grade"), Some(&json!("63")));
    assert_eq!(parsed.details.get("details"), Some(&json!("Crisp")));
    assert_eq!(
        parsed.details.get("banknote_details"),
        Some(&json!("Crisp"))
    );
    assert_eq!(parsed.details.get("security"), Some(&json!("Thread")));
    assert_eq!(parsed.details.get("population"), Some(&json!(12.5)));
    assert_eq!(parsed.details.get("pop_higher"), Some(&Value::Null));
    assert_eq!(parsed.details.get("opq"), Some(&Value::Null));
    assert_eq!(parsed.details.get("nfc_secure"), Some(&Value::Null));
    assert!(parsed.images.is_empty());
}

#[test]
fn pcgs_embedded_values_read_the_popup_url_and_reverse_side() {
    let html = r#"
          <script>const data = [{certNo:"1",gradeDesc:"No number",opq:false,
            images:[{showThumbnail:false,label:"Reverse",downloadUrl:"https:\/\/i.example\/d.jpg",thumbnailUrl:"https:\/\/i.example\/t.jpg",popupUrl:"https:\/\/i.example\/p.jpg"}]}]; Promise.all([])</script>"#;
    let parsed = parse_pcgs(
        html,
        "https://www.pcgs.com/banknotes/cert/1",
        &NoteRef::default(),
    );
    assert_eq!(parsed.details.get("grade"), Some(&json!("No number")));
    assert_eq!(parsed.details.get("opq"), Some(&json!(false)));
    assert_eq!(parsed.images.len(), 2);
    assert_eq!(parsed.images[0].side, "back");
    assert_eq!(parsed.images[0].variant, "full");
    assert_eq!(parsed.images[0].url, "https://i.example/p.jpg");
    assert_eq!(parsed.images[1].variant, "thumbnail");
    assert_eq!(parsed.images[1].url, "https://i.example/t.jpg");
}

#[test]
fn normalize_grade_covers_the_desc_fallbacks() {
    assert_eq!(normalize_grade(None, None, None), None);
    assert_eq!(
        normalize_grade(Some("  "), Some("Gem 65"), Some(true)),
        Some("65 PPQ".to_owned())
    );
    assert_eq!(
        normalize_grade(Some("64"), Some("ignored"), Some(false)),
        Some("64".to_owned())
    );
    assert_eq!(
        normalize_grade(Some("64"), Some("ignored"), None),
        Some("64".to_owned())
    );
}

#[test]
fn tqg_skips_missing_cells_and_extra_images() {
    let html = r#"
          <div class="query_wrap">
            <table>
              <tr><td>Only one</td></tr>
              <tr><td>Grade <span>(x)</span>:</td><td>66</td></tr>
              <tr><td>Empty:</td><td>  </td></tr>
            </table>
            <div class="thumbs">
              <img src="/one.jpg" />
              <img src="/two.jpg" />
              <img src="/three.jpg" />
              <img />
              <img src="http://[" />
            </div>
          </div>"#;
    let note = NoteRef {
        serial: Some("S9".to_owned()),
        catalog_number: Some("C9".to_owned()),
        id: Some("9".to_owned()),
    };
    let parsed = parse_tqg(html, "https://tqggrading.com/query/x", &note);
    assert_eq!(parsed.details.get("grade"), Some(&json!("66")));
    assert_eq!(parsed.cert_number, "x");
    let sides: Vec<&str> = parsed
        .images
        .iter()
        .map(|image| image.side.as_str())
        .collect();
    assert_eq!(sides, vec!["front", "back", "image_3"]);
}

#[test]
fn tqg_cert_fallbacks_and_folder_parsing() {
    let note = NoteRef {
        serial: Some("S9".to_owned()),
        catalog_number: Some("C9".to_owned()),
        id: Some("9".to_owned()),
    };
    assert_eq!(
        parse_tqg("<div></div>", "https://x.example/", &note).cert_number,
        "S9"
    );
    let note = NoteRef {
        catalog_number: Some("C9".to_owned()),
        id: Some("9".to_owned()),
        ..NoteRef::default()
    };
    assert_eq!(
        parse_tqg("<div></div>", "https://x.example/", &note).cert_number,
        "C9"
    );
    let note = NoteRef {
        id: Some("9".to_owned()),
        ..NoteRef::default()
    };
    assert_eq!(
        parse_tqg("<div></div>", "https://x.example/", &note).cert_number,
        "9"
    );
    assert_eq!(tqg_query_folder("not a url"), None);
    assert_eq!(tqg_query_folder("https://tqggrading.com/other/abc"), None);
    assert_eq!(
        tqg_query_folder("HTTPS://TQGGrading.com/query/AbC"),
        Some("AbC".to_owned())
    );
}

#[test]
fn content_ready_accepts_the_pmg_image_marker() {
    assert!(content_ready(
        ScraperKind::Pmg,
        r#"<div class="certlookup-images-item"></div>"#
    ));
}

#[test]
fn scraper_selection_ignores_a_bare_pcgs_company() {
    assert_eq!(
        scraper_for_note("https://www.pcgs.com/other/1", "pcgs"),
        None
    );
    assert_eq!(
        scraper_for_note("HTTPS://WWW.PMGNOTES.COM/cert/1", ""),
        Some(ScraperKind::Pmg)
    );
}
