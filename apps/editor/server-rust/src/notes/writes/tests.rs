use super::*;
use serde_json::json;

#[test]
fn denomination_formatting_matches_node() {
    assert_eq!(normalize_denomination("1000 Lei"), "1,000 Lei");
    assert_eq!(normalize_denomination("100000 Lei"), "100,000 Lei");
    assert_eq!(normalize_denomination("1000.50 Lei"), "1,000.50 Lei");
    assert_eq!(normalize_denomination("1000 Lei 1991"), "1,000 Lei 1991");
    assert_eq!(normalize_denomination("1000 lei"), "1,000 lei");
    assert_eq!(normalize_denomination("P-82 1000 Lei"), "P-82 1000 Lei");
    assert_eq!(normalize_denomination("1,000 Lei"), "1,000 Lei");
    assert_eq!(normalize_denomination("   "), "");
    assert_eq!(normalize_denomination(""), "");
}

#[test]
fn issue_date_normalization_matches_node() {
    assert_eq!(normalize_issue_date("1991"), "1991");
    assert_eq!(normalize_issue_date("1/1/1991"), "01/01/1991");
    assert_eq!(normalize_issue_date("06/18/1948"), "06/18/1948");
    assert_eq!(normalize_issue_date("1/1991"), "01/1991");
    assert_eq!(normalize_issue_date("1/1"), "01/01");
    assert_eq!(normalize_issue_date("1/1/91"), "01/01/91");
    assert_eq!(normalize_issue_date(" 1/1/1991 "), "01/01/1991");
    assert_eq!(normalize_issue_date("circa 1991"), "circa 1991");
    assert_eq!(normalize_issue_date(""), "");
}

#[test]
fn tag_names_collapse_whitespace() {
    assert_eq!(normalize_tag_name("  rare   paper "), "rare paper");
    assert_eq!(normalize_tag_name("a\tb\nc"), "a b c");
    assert_eq!(normalize_tag_name("   "), "");
}

#[test]
fn tags_normalize_like_the_route() {
    assert_eq!(normalize_tags(Some(&json!(["a", "b"]))), vec!["a", "b"]);
    assert_eq!(normalize_tags(Some(&json!("solo"))), vec!["solo"]);
    assert!(normalize_tags(Some(&json!(5))).is_empty());
    assert!(normalize_tags(None).is_empty());
}

#[test]
fn scraped_data_follows_the_falsy_rule() {
    let payload = sanitize_payload(&json!({})).expect("empty sanitizes");
    assert_eq!(payload.scraped_data, None);
    for falsy in [json!(null), json!(""), json!(false), json!(0)] {
        let payload = sanitize_payload(&json!({ "scraped_data": falsy })).expect("falsy sanitizes");
        assert_eq!(payload.scraped_data, None, "{falsy}");
    }
    let payload = sanitize_payload(&json!({ "scraped_data": "{\"a\":1}" })).expect("string parses");
    assert_eq!(payload.scraped_data, Some(json!({ "a": 1 })));
    assert!(sanitize_payload(&json!({ "scraped_data": "{oops" })).is_err());
    let object = json!({ "scraped_data": { "a": 1 } });
    assert_eq!(
        sanitize_payload(&object)
            .expect("object passes")
            .scraped_data,
        Some(json!({ "a": 1 }))
    );
}

#[test]
fn node_string_mirrors_js_string_coercion() {
    assert_eq!(node_string(&Value::Null), "");
    assert_eq!(node_string(&json!(true)), "true");
    assert_eq!(node_string(&json!(5)), "5");
    assert_eq!(node_string(&json!("x")), "x");
    assert_eq!(node_string(&json!([1, 2])), "1,2");
    assert_eq!(node_string(&json!({ "a": 1 })), "[object Object]");
    assert_eq!(normalize_tags(Some(&json!([{}]))), vec!["[object Object]"]);
}

#[test]
fn move_modes_parse_exactly() {
    assert_eq!(
        MoveMode::parse(Some(&json!("start"))),
        Some(MoveMode::Start)
    );
    assert_eq!(MoveMode::parse(Some(&json!("end"))), Some(MoveMode::End));
    assert_eq!(
        MoveMode::parse(Some(&json!("before"))),
        Some(MoveMode::Before)
    );
    assert_eq!(
        MoveMode::parse(Some(&json!("after"))),
        Some(MoveMode::After)
    );
    assert_eq!(MoveMode::parse(Some(&json!("middle"))), None);
    assert_eq!(MoveMode::parse(None), None);
}
