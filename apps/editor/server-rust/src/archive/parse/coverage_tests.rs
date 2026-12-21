use super::*;

#[test]
fn selected_ids_skip_empty_parts() {
    assert_eq!(parse_selected_ids(Some("1,,2,")), Some(vec![1, 2]));
}
