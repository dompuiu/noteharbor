//! Request parsing and response header encoding for the archive routes.

use std::collections::HashSet;

use super::ArchiveError;

/// Replace is the default; anything but `replace`/`merge` is a 400.
pub fn parse_import_mode(raw: Option<&str>) -> Result<String, ArchiveError> {
    match raw {
        None => Ok("replace".to_owned()),
        Some(value) if value.trim().is_empty() => Ok("replace".to_owned()),
        Some(value) => {
            let normalized = value.trim().to_lowercase();
            if normalized == "replace" || normalized == "merge" {
                Ok(normalized)
            } else {
                Err(ArchiveError::bad_request(format!(
                    "Unknown import mode \"{value}\". Use \"replace\" or \"merge\"."
                )))
            }
        }
    }
}

/// A missing filter means "no explicit selection" (`None`); a present one is
/// comma-split, `Number()`-coerced, and reduced to unique positive integers.
pub fn parse_selected_ids(raw: Option<&str>) -> Option<Vec<i64>> {
    let raw = raw?;
    let mut seen = HashSet::new();
    let mut values = Vec::new();
    for part in raw.split(',') {
        let trimmed = part.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Ok(number) = trimmed.parse::<f64>() {
            if number.is_finite() && number.fract() == 0.0 {
                let id = number as i64;
                if id > 0 && seen.insert(id) {
                    values.push(id);
                }
            }
        }
    }
    Some(values)
}

/// The export reports omitted showcases through a response header: the name
/// list as JSON, percent-encoded so commas, quotes, and non-ASCII stay
/// header-safe. Ids are meaningless after renumbering, so only names travel.
pub fn encode_omitted_showcases_header(names: &[String]) -> String {
    let encoded_json = serde_json::to_string(names).unwrap_or_else(|_| "[]".to_owned());
    let mut out = String::with_capacity(encoded_json.len());
    for byte in encoded_json.bytes() {
        if matches!(byte, b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'!' | b'~' | b'*' | b'\'' | b'(' | b')')
        {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

#[cfg(test)]
mod tests {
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
}

#[cfg(test)]
mod coverage_tests {
    use super::*;

    #[test]
    fn selected_ids_skip_empty_parts() {
        assert_eq!(parse_selected_ids(Some("1,,2,")), Some(vec![1, 2]));
    }
}
