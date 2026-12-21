use super::*;

#[test]
fn default_archive_filename_is_a_dated_zip() {
    let name = default_archive_filename();
    let date = name
        .strip_prefix("noteharbor-archive-")
        .and_then(|rest| rest.strip_suffix(".zip"))
        .expect("dated archive name");

    assert_eq!(date.len(), 10, "{name}");
    assert_eq!(&date[4..5], "-", "{name}");
    assert_eq!(&date[7..8], "-", "{name}");
    assert!(date[..4].chars().all(|c| c.is_ascii_digit()), "{name}");
    assert!(date[5..7].chars().all(|c| c.is_ascii_digit()), "{name}");
    assert!(date[8..].chars().all(|c| c.is_ascii_digit()), "{name}");
}
