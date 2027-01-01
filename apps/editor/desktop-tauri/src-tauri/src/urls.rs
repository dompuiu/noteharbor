//! External-URL guard parity with `isExternalUrl()` in `main.js`.
//!
//! Same-origin navigations stay in the WebView (this is what keeps the
//! `assignLocation` seam working: post-import redirects are same-origin
//! `window.location.assign()` calls, never hard reloads). Anything else with
//! an `http(s)`-style scheme opens in the system browser.

const LOCAL_SCHEMES: [&str; 3] = ["about", "data", "javascript"];

/// Validates a link the UI asks the shell to open in the system browser.
pub fn external_http_url(url: &str) -> Result<url::Url, String> {
    let parsed = url::Url::parse(url).map_err(|error| format!("Invalid link: {error}"))?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        _ => Err("Only http and https links can be opened.".to_owned()),
    }
}

/// Returns true when `url` should open externally rather than navigate the
/// WebView. Relative URLs and parse failures return false (in-page).
pub fn is_external_url(url: &str, app_url: &str) -> bool {
    let parsed = match url::Url::parse(url) {
        Ok(parsed) => parsed,
        Err(_) => return false,
    };
    let app = match url::Url::parse(app_url) {
        Ok(app) => app,
        Err(_) => return false,
    };
    if parsed.origin() == app.origin() {
        return false;
    }
    !LOCAL_SCHEMES.contains(&parsed.scheme())
}

#[cfg(test)]
mod tests {
    use super::*;

    const APP: &str = "http://127.0.0.1:1234/";

    #[test]
    fn same_origin_stays_in_webview() {
        assert!(!is_external_url("http://127.0.0.1:1234/catalog", APP));
        assert!(!is_external_url("/catalog", APP));
    }

    #[test]
    fn cross_origin_http_opens_externally() {
        assert!(is_external_url("https://example.com/", APP));
        assert!(is_external_url("http://127.0.0.1:9999/", APP));
    }

    #[test]
    fn local_schemes_never_open_externally() {
        assert!(!is_external_url("about:blank", APP));
        assert!(!is_external_url("data:text/plain,hi", APP));
        assert!(!is_external_url("javascript:void(0)", APP));
    }

    #[test]
    fn external_http_url_accepts_only_web_links() {
        assert_eq!(
            external_http_url("https://example.com/note").map(|url| url.as_str().to_owned()),
            Ok("https://example.com/note".to_owned()),
        );
        assert_eq!(
            external_http_url("http://example.com/note").map(|url| url.as_str().to_owned()),
            Ok("http://example.com/note".to_owned()),
        );
        assert!(external_http_url("file:///etc/passwd").is_err());
        assert!(external_http_url("javascript:void(0)").is_err());
        assert!(external_http_url("not a url").is_err());
    }
}
