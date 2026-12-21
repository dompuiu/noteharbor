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
mod tests;

#[cfg(test)]
mod coverage_tests;
