use super::*;

#[test]
fn query_values_joins_repeated_keys_in_order() {
    let params = vec![
        ("a".to_owned(), "1".to_owned()),
        ("b".to_owned(), "2".to_owned()),
        ("a".to_owned(), "3".to_owned()),
    ];
    assert_eq!(query_values(&params, "a"), Some("1,3".to_owned()));
    assert_eq!(query_values(&params, "missing"), None);
}
