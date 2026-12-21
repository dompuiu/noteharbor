use super::*;
use serde_json::json;

#[test]
fn owned_parsing_accepts_numbers_strings_and_refuses_objects() {
    assert_eq!(parse_owned(&json!(true)), Ok(true));
    assert_eq!(parse_owned(&json!(0)), Ok(false));
    assert_eq!(parse_owned(&json!(2)), Ok(true));
    for truthy in ["1", "true", " YES ", "on"] {
        assert_eq!(parse_owned(&json!(truthy)), Ok(true), "{truthy}");
    }
    for falsy in ["0", "false", "no", "off", ""] {
        assert_eq!(parse_owned(&json!(falsy)), Ok(false), "{falsy}");
    }
    assert_eq!(
        parse_owned(&json!("maybe")).unwrap_err(),
        "owned must be a boolean."
    );
    assert_eq!(
        parse_owned(&json!({})).unwrap_err(),
        "owned must be a boolean."
    );
}

#[test]
fn sanitizing_accepts_a_raw_array_payload() {
    let payload = sanitize_payload(&json!({ "scraped_data": [1, 2] })).expect("array");
    assert_eq!(payload.scraped_data, Some(json!([1, 2])));
}

#[test]
fn helper_guards_skip_empty_tags_and_ids() {
    let conn = rusqlite::Connection::open_in_memory().expect("memory");
    assert!(ensure_tag(&conn, 1, "   ").expect("blank tag").is_none());
    assert!(notes_by_ids(&conn, &[]).expect("no ids").is_empty());
    assert_eq!(
        normalize_tag_list(&[
            " a ".to_owned(),
            "A".to_owned(),
            "  ".to_owned(),
            "b c".to_owned(),
        ]),
        vec!["a".to_owned(), "b c".to_owned()]
    );
}
