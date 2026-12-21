use super::*;

#[test]
fn import_mode_defaults_to_replace_and_rejects_unknown() {
    assert_eq!(
        parse_import_mode(None).expect("default").as_str(),
        "replace"
    );
    assert_eq!(
        parse_import_mode(Some("")).expect("blank").as_str(),
        "replace"
    );
    assert_eq!(
        parse_import_mode(Some("merge")).expect("merge").as_str(),
        "merge"
    );
    let error = parse_import_mode(Some("overwrite")).expect_err("unknown mode");
    assert_eq!(error.status, 400);
    assert_eq!(
        error.message,
        "Unknown import mode \"overwrite\". Use \"replace\" or \"merge\"."
    );
}

#[test]
fn selected_ids_coerce_like_number_and_dedupe() {
    assert_eq!(parse_selected_ids(None), None);
    assert_eq!(
        parse_selected_ids(Some("1,2, 2,abc,0,-3,2.5")),
        Some(vec![1, 2])
    );
    assert_eq!(parse_selected_ids(Some("nope")), Some(vec![]));
}

#[test]
fn omitted_header_is_uri_encoded_json_names() {
    let header = encode_omitted_showcases_header(&["A, B".to_owned(), "C\"d".to_owned()]);
    let decoded: Vec<String> =
        serde_json::from_str(&percent_decode(&header)).expect("decodes to names");
    assert_eq!(decoded, vec!["A, B", "C\"d"]);
    assert!(!header.contains(',') || header.contains("%2C"));
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(byte) = u8::from_str_radix(&input[i + 1..i + 3], 16) {
                out.push(byte);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8(out).expect("utf8")
}
