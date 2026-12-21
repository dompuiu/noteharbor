use super::*;

#[test]
fn scraped_image_urls_upgrade_and_validate() {
    let upgraded = normalize_scraped_url("http://example.com/a.jpg").expect("http upgrades");
    assert_eq!(upgraded.as_str(), "https://example.com/a.jpg");
    assert!(normalize_scraped_url("https://example.com/a.jpg").is_ok());
    assert_eq!(
        normalize_scraped_url("ftp://example.com/a.jpg").unwrap_err(),
        "Only HTTP(S) image URLs are accepted."
    );
    assert_eq!(
        normalize_scraped_url("not a url").unwrap_err(),
        "Invalid image URL."
    );
}
