//! Note writes: payload sanitization, tag links, sibling identity and the
//! mutation helpers behind the routes.

use std::collections::{HashMap, HashSet};

use regex::Regex;
use rusqlite::{params, Connection};
use serde_json::Value;

use crate::{
    db::{classify, DbError},
    images::{self, get_note_images_dir},
};

use super::model::{
    attach_tags, get_note, get_note_in_collection, list_notes, map_note, tag_map, Note, Tag,
    NOTE_FIELDS,
};

/// `normalizeTagName`: trim + collapse internal whitespace runs.
pub fn normalize_tag_name(name: &str) -> String {
    name.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn ensure_tag(conn: &Connection, collection_id: i64, name: &str) -> Result<Option<Tag>, DbError> {
    let normalized = normalize_tag_name(name);
    if normalized.is_empty() {
        return Ok(None);
    }
    conn.execute(
        "INSERT OR IGNORE INTO tags (name, collection_id) VALUES (?1, ?2)",
        params![normalized, collection_id],
    )
    .map_err(classify)?;
    let mut stmt = conn
        .prepare("SELECT id, name FROM tags WHERE collection_id = ?1 AND lower(name) = lower(?2)")
        .map_err(classify)?;
    match stmt.query_row(params![collection_id, normalized], |row| {
        Ok(Tag {
            id: row.get(0)?,
            name: row.get(1)?,
        })
    }) {
        Ok(tag) => Ok(Some(tag)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

/// `replaceNoteTags`: clear links, then find-or-create each normalized,
/// deduplicated name in the target collection's scope.
fn replace_note_tags(
    conn: &Connection,
    note_id: i64,
    tag_names: &[String],
    collection_id: i64,
) -> Result<(), DbError> {
    conn.execute(
        "DELETE FROM banknote_tags WHERE banknote_id = ?1",
        params![note_id],
    )
    .map_err(classify)?;
    let mut seen: HashSet<String> = HashSet::new();
    for name in tag_names {
        let normalized = normalize_tag_name(name);
        if normalized.is_empty() || !seen.insert(normalized.clone()) {
            continue;
        }
        if let Some(tag) = ensure_tag(conn, collection_id, &normalized)? {
            conn.execute(
                "INSERT OR IGNORE INTO banknote_tags (banknote_id, tag_id) VALUES (?1, ?2)",
                params![note_id, tag.id],
            )
            .map_err(classify)?;
        }
    }
    Ok(())
}

/// Normalizes a Tag name list the way the bulk route documents: trim, collapse
/// whitespace, drop blanks and dedupe case-insensitively while keeping the
/// first spelling the collector sent.
pub(super) fn normalize_tag_list(names: &[String]) -> Vec<String> {
    let mut seen: HashSet<String> = HashSet::new();
    let mut normalized_names = Vec::new();
    for name in names {
        let normalized = normalize_tag_name(name);
        if normalized.is_empty() || !seen.insert(normalized.to_lowercase()) {
            continue;
        }
        normalized_names.push(normalized);
    }
    normalized_names
}

/// Whether every id names a Note in the collection. A bulk write checks this
/// before its transaction so an unknown or foreign id answers 404 and writes
/// nothing.
fn notes_belong_to_collection(
    conn: &Connection,
    note_ids: &[i64],
    collection_id: i64,
) -> Result<bool, DbError> {
    let existing_ids: HashSet<i64> = list_notes(conn, collection_id)?
        .into_iter()
        .map(|note| note.id)
        .collect();
    Ok(note_ids.iter().all(|id| existing_ids.contains(id)))
}

/// The affected Notes after a bulk write, in the order the caller sent.
fn notes_in_caller_order(
    conn: &Connection,
    note_ids: &[i64],
    collection_id: i64,
) -> Result<Vec<Note>, DbError> {
    let updated: HashMap<i64, Note> = list_notes(conn, collection_id)?
        .into_iter()
        .map(|note| (note.id, note))
        .collect();
    Ok(note_ids
        .iter()
        .filter_map(|id| updated.get(id).cloned())
        .collect())
}

/// Adds and removes Tags across several Notes in one transaction. `None` means
/// at least one note id was unknown or belonged to another collection: nothing
/// was written, and the route answers the documented 404. Adds find or create
/// the Tag in the collection's scope, while removes drop only the link and
/// leave the Tag row alone.
pub(super) fn update_note_tags_row(
    conn: &mut Connection,
    note_ids: &[i64],
    add: &[String],
    remove: &[String],
    collection_id: i64,
) -> Result<Option<Vec<Note>>, DbError> {
    if !notes_belong_to_collection(conn, note_ids, collection_id)? {
        return Ok(None);
    }

    let tx = conn.transaction().map_err(classify)?;
    for name in add {
        if let Some(tag) = ensure_tag(&tx, collection_id, name)? {
            for note_id in note_ids {
                tx.execute(
                    "INSERT OR IGNORE INTO banknote_tags (banknote_id, tag_id) VALUES (?1, ?2)",
                    params![note_id, tag.id],
                )
                .map_err(classify)?;
            }
        }
    }
    for name in remove {
        let mut stmt = tx
            .prepare("SELECT id FROM tags WHERE collection_id = ?1 AND lower(name) = lower(?2)")
            .map_err(classify)?;
        let tag_id = match stmt.query_row(params![collection_id, name], |row| row.get::<_, i64>(0))
        {
            Ok(id) => Some(id),
            Err(rusqlite::Error::QueryReturnedNoRows) => None,
            Err(error) => return Err(classify(error)),
        };
        if let Some(tag_id) = tag_id {
            for note_id in note_ids {
                tx.execute(
                    "DELETE FROM banknote_tags WHERE banknote_id = ?1 AND tag_id = ?2",
                    params![note_id, tag_id],
                )
                .map_err(classify)?;
            }
        }
    }
    tx.commit().map_err(classify)?;

    // One fresh list after the commit carries the new links and the Tag rows
    // they point at.
    Ok(Some(notes_in_caller_order(conn, note_ids, collection_id)?))
}

/// Sets the library-wide `owned` flag across several Notes in one
/// transaction. `None` means at least one note id was unknown or belonged to
/// another collection: nothing was written, and the route answers the
/// documented 404.
pub(super) fn update_notes_owned_row(
    conn: &mut Connection,
    note_ids: &[i64],
    owned: bool,
    collection_id: i64,
) -> Result<Option<Vec<Note>>, DbError> {
    if !notes_belong_to_collection(conn, note_ids, collection_id)? {
        return Ok(None);
    }

    let tx = conn.transaction().map_err(classify)?;
    for note_id in note_ids {
        tx.execute(
            "UPDATE banknotes
             SET owned = ?1, updated_at = datetime('now')
             WHERE id = ?2 AND collection_id = ?3",
            params![owned, note_id, collection_id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;

    // One fresh list after the commit carries the new flag.
    Ok(Some(notes_in_caller_order(conn, note_ids, collection_id)?))
}

// ---------------------------------------------------------------------------
// Note writes
// ---------------------------------------------------------------------------

/// Sanitized create/update payload (mirrors `sanitizeNotePayload`).
#[derive(Debug, Clone)]
pub struct NotePayload {
    pub denomination: String,
    pub issue_date: String,
    pub catalog_number: String,
    pub grading_company: String,
    pub grade: String,
    pub watermark: String,
    pub serial: String,
    pub url: String,
    pub notes: String,
    pub owned: bool,
    pub tags: Vec<String>,
    pub scraped_data: Option<Value>,
}

/// JS `String(x)` for tag/field coercion (`normalizeTagName`'s
/// `String(name ?? '')` and `String(body.x ?? '')`): nullish is blank,
/// arrays join with `,`, objects are `[object Object]`.
pub fn node_string(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(number) => number.to_string(),
        Value::String(text) => text.clone(),
        Value::Array(items) => items.iter().map(node_string).collect::<Vec<_>>().join(","),
        Value::Object(_) => "[object Object]".to_owned(),
    }
}

/// `normalizeDenomination`: thousands-separate a leading amount (`1000 Lei` →
/// `1,000 Lei`), preserving decimals and suffix text.
pub fn normalize_denomination(value: &str) -> String {
    static PATTERN: std::sync::OnceLock<Regex> = std::sync::OnceLock::new();
    let pattern = PATTERN
        .get_or_init(|| Regex::new(r"^(\d[\d,]*)(\.\d+)?(.*)$").expect("denomination pattern"));
    let trimmed = value.trim();
    let Some(captures) = pattern.captures(trimmed) else {
        return trimmed.to_owned();
    };
    let raw_integer = captures.get(1).map_or("", |part| part.as_str());
    let decimal = captures.get(2).map_or("", |part| part.as_str());
    let suffix = captures.get(3).map_or("", |part| part.as_str());
    let digits: String = raw_integer.chars().filter(|char| *char != ',').collect();
    if digits.is_empty() || !digits.chars().all(|char| char.is_ascii_digit()) {
        return trimmed.to_owned();
    }
    // `\B(?=(\d{3})+(?!\d))`: a comma before every group of three, from the
    // right, never at the start.
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);
    for (index, char) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index).is_multiple_of(3) {
            grouped.push(',');
        }
        grouped.push(char);
    }
    format!("{grouped}{decimal}{suffix}")
}

/// `normalizeIssueDate`: zero-pad month/day parts of slash dates.
pub fn normalize_issue_date(value: &str) -> String {
    let normalized = value.trim();
    if normalized.is_empty() || !normalized.contains('/') {
        return normalized.to_owned();
    }
    if normalized.len() == 4 && normalized.chars().all(|char| char.is_ascii_digit()) {
        return normalized.to_owned();
    }
    normalized
        .split('/')
        .enumerate()
        .map(|(index, part)| {
            if index < 2 && part.len() == 1 && part.chars().all(|char| char.is_ascii_digit()) {
                format!("0{part}")
            } else {
                part.to_owned()
            }
        })
        .collect::<Vec<_>>()
        .join("/")
}

// ---------------------------------------------------------------------------
// Siblings
// ---------------------------------------------------------------------------

/// The one server-owned identity for Siblings: trimmed and case-folded Catalog
/// value, write-normalized Denomination, write-normalized Issue date. All three
/// parts must be non-empty; an untyped Note has no key and no siblings.
fn sibling_key(
    catalog_number: Option<&str>,
    denomination: Option<&str>,
    issue_date: Option<&str>,
) -> Option<String> {
    let catalog = catalog_number
        .unwrap_or("")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase();
    let denomination = normalize_denomination(denomination.unwrap_or(""));
    let issue_date = normalize_issue_date(issue_date.unwrap_or(""));

    if catalog.is_empty() || denomination.is_empty() || issue_date.is_empty() {
        return None;
    }

    Some(format!("{catalog}\u{1f}{denomination}\u{1f}{issue_date}"))
}

/// One identity scan row: the Note id and its sibling key, if it has one.
fn sibling_key_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<(i64, Option<String>)> {
    let id: i64 = row.get(0)?;
    let catalog: Option<String> = row.get(1)?;
    let denomination: Option<String> = row.get(2)?;
    let issue_date: Option<String> = row.get(3)?;
    Ok((
        id,
        sibling_key(
            catalog.as_deref(),
            denomination.as_deref(),
            issue_date.as_deref(),
        ),
    ))
}

/// Every Note's sibling count, in one scan of the identity columns. The count
/// is the size of the Note's sibling group minus the Note itself, so two Notes
/// with the same key both see the other one.
pub(crate) fn sibling_counts(conn: &Connection) -> Result<HashMap<i64, usize>, DbError> {
    let mut stmt = conn
        .prepare("SELECT id, catalog_number, denomination, issue_date FROM banknotes")
        .map_err(classify)?;
    let notes: Vec<(i64, Option<String>)> = stmt
        .query_map([], sibling_key_row)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;

    let mut groups: HashMap<String, usize> = HashMap::new();
    for (_, key) in &notes {
        if let Some(key) = key {
            *groups.entry(key.clone()).or_insert(0) += 1;
        }
    }

    Ok(notes
        .into_iter()
        .map(|(id, key)| {
            let count = key
                .and_then(|key| groups.get(&key).copied())
                .unwrap_or(0)
                .saturating_sub(1);
            (id, count)
        })
        .collect())
}

/// Notes by id, in the caller's order, with their tags. The sibling endpoint
/// uses this after it has ranked the ids in one scan.
fn notes_by_ids(conn: &Connection, ids: &[i64]) -> Result<Vec<Note>, DbError> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("SELECT {NOTE_FIELDS} FROM banknotes WHERE id IN ({placeholders})");
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    let rows = stmt
        .query_map(rusqlite::params_from_iter(ids.iter()), map_note)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let tags = tag_map(conn, None)?;
    let mut by_id: HashMap<i64, Note> = attach_tags(rows, &tags)
        .into_iter()
        .map(|note| (note.id, note))
        .collect();

    Ok(ids.iter().filter_map(|id| by_id.remove(id)).collect())
}

/// A Note's siblings, ordered Owned before Seen, then Collection name
/// (case-insensitive), serial, and id. One scan ranks the ids; a second read
/// loads the full Notes.
pub(super) fn sibling_notes(conn: &Connection, note: &Note) -> Result<Vec<Note>, DbError> {
    let Some(key) = sibling_key(
        note.catalog_number.as_deref(),
        note.denomination.as_deref(),
        note.issue_date.as_deref(),
    ) else {
        return Ok(Vec::new());
    };

    let mut stmt = conn
        .prepare(
            "SELECT banknotes.id, banknotes.catalog_number, banknotes.denomination,
                    banknotes.issue_date
             FROM banknotes
             INNER JOIN collections ON collections.id = banknotes.collection_id
             ORDER BY banknotes.owned DESC,
                      collections.name COLLATE NOCASE ASC,
                      COALESCE(banknotes.serial, '') ASC,
                      banknotes.id ASC",
        )
        .map_err(classify)?;
    let ids: Vec<i64> = stmt
        .query_map([], sibling_key_row)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?
        .into_iter()
        .filter(|(id, candidate)| *id != note.id && candidate.as_deref() == Some(key.as_str()))
        .map(|(id, _)| id)
        .collect();

    notes_by_ids(conn, &ids)
}

/// `normalizeTags`: an array passes through, a single string becomes one tag,
/// anything else is no tags.
pub fn normalize_tags(value: Option<&Value>) -> Vec<String> {
    match value {
        Some(Value::Array(items)) => items.iter().map(node_string).collect(),
        Some(Value::String(text)) => vec![text.clone()],
        _ => Vec::new(),
    }
}

fn payload_string(body: &Value, key: &str) -> String {
    body.get(key)
        .map(node_string)
        .unwrap_or_default()
        .trim()
        .to_owned()
}

/// `owned` is the Note's library-wide flag. A new Note is unowned unless the
/// payload says otherwise; JSON booleans and numbers and the multipart form's
/// `true`/`false` text all read the same way. Anything else is an invalid
/// body, reported as a 400 like an unparsable `scraped_data`.
pub(super) fn parse_owned(value: &Value) -> Result<bool, String> {
    match value {
        Value::Bool(flag) => Ok(*flag),
        Value::Number(number) => Ok(number.as_f64().is_some_and(|value| value != 0.0)),
        Value::String(text) => match text.trim().to_lowercase().as_str() {
            "1" | "true" | "yes" | "on" => Ok(true),
            "0" | "false" | "no" | "off" | "" => Ok(false),
            _ => Err("owned must be a boolean.".to_owned()),
        },
        _ => Err("owned must be a boolean.".to_owned()),
    }
}

fn payload_owned(body: &Value) -> Result<bool, String> {
    match body.get("owned") {
        None | Some(Value::Null) => Ok(false),
        Some(value) => parse_owned(value),
    }
}

/// Sanitizes the note payload, including the falsy-`scraped_data` rule: a
/// missing, null, empty-string, `false`, or numeric payload means null; a
/// non-empty string must parse as JSON; any other object passes through.
pub fn sanitize_payload(body: &Value) -> Result<NotePayload, String> {
    let scraped_data = match body.get("scraped_data") {
        None | Some(Value::Null) => None,
        Some(Value::Bool(_)) => None,
        Some(Value::Number(_)) => None,
        Some(Value::String(text)) if text.is_empty() => None,
        Some(Value::String(text)) => match serde_json::from_str(text) {
            Ok(parsed) => Some(parsed),
            Err(_) => return Err("Invalid scraped_data payload.".to_owned()),
        },
        Some(other) if other.is_object() || other.is_array() => Some(other.clone()),
        _ => None,
    };
    Ok(NotePayload {
        denomination: normalize_denomination(&payload_string(body, "denomination")),
        issue_date: normalize_issue_date(&payload_string(body, "issue_date")),
        catalog_number: payload_string(body, "catalog_number"),
        grading_company: payload_string(body, "grading_company"),
        grade: payload_string(body, "grade"),
        watermark: payload_string(body, "watermark"),
        serial: payload_string(body, "serial"),
        url: payload_string(body, "url"),
        notes: payload_string(body, "notes"),
        owned: payload_owned(body)?,
        tags: normalize_tags(body.get("tags")),
        scraped_data,
    })
}

fn scraped_data_json(payload: &NotePayload) -> Option<String> {
    payload.scraped_data.as_ref().map(|data| data.to_string())
}

pub(super) fn create_note_row(
    conn: &mut Connection,
    collection_id: i64,
    payload: &NotePayload,
    images_json: &str,
) -> Result<Note, DbError> {
    let tx = conn.transaction().map_err(classify)?;
    tx.execute(
        "INSERT INTO banknotes (
           collection_id, display_order, denomination, issue_date,
           catalog_number, grading_company, grade, watermark, serial, url,
           notes, owned, scraped_data, images, created_at, updated_at
         )
         VALUES (
           ?1, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM banknotes WHERE collection_id = ?1),
           ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13,
           datetime('now'), datetime('now')
         )",
        params![
            collection_id,
            payload.denomination,
            payload.issue_date,
            payload.catalog_number,
            payload.grading_company,
            payload.grade,
            payload.watermark,
            payload.serial,
            payload.url,
            payload.notes,
            payload.owned,
            scraped_data_json(payload),
            images_json,
        ],
    )
    .map_err(classify)?;
    let note_id = tx.last_insert_rowid();
    replace_note_tags(&tx, note_id, &payload.tags, collection_id)?;
    tx.commit().map_err(classify)?;
    get_note_in_collection(conn, note_id, collection_id)?
        .ok_or_else(|| DbError::Failed("Note not found.".to_owned()))
}

pub(super) fn update_note_row(
    conn: &mut Connection,
    images_dir: &std::path::Path,
    note_id: i64,
    collection_id: i64,
    payload: &NotePayload,
    images_json: &str,
) -> Result<Note, DbError> {
    if get_note(conn, note_id)?.is_none() {
        return Err(DbError::Failed("Note not found.".to_owned()));
    }
    let tx = conn.transaction().map_err(classify)?;
    tx.execute(
        "UPDATE banknotes
         SET denomination = ?1, issue_date = ?2, catalog_number = ?3,
             grading_company = ?4, grade = ?5, watermark = ?6, serial = ?7,
             url = ?8, notes = ?9, owned = ?10, scraped_data = ?11,
             images = ?12, updated_at = datetime('now')
         WHERE id = ?13",
        params![
            payload.denomination,
            payload.issue_date,
            payload.catalog_number,
            payload.grading_company,
            payload.grade,
            payload.watermark,
            payload.serial,
            payload.url,
            payload.notes,
            payload.owned,
            scraped_data_json(payload),
            images_json,
            note_id,
        ],
    )
    .map_err(classify)?;
    replace_note_tags(&tx, note_id, &payload.tags, collection_id)?;
    tx.commit().map_err(classify)?;
    let images_value: Value = serde_json::from_str(images_json).unwrap_or(Value::Null);
    images::remove_stale_managed_files(images_dir, note_id, &images_value);
    get_note_in_collection(conn, note_id, collection_id)?
        .ok_or_else(|| DbError::Failed("Note not found.".to_owned()))
}

fn remove_managed_note_images(images_dir: &std::path::Path, note_id: i64) {
    let dir = get_note_images_dir(images_dir, note_id);
    if dir.is_dir() {
        let _ = std::fs::remove_dir_all(&dir);
    }
}

pub(super) fn delete_note_row(
    conn: &mut Connection,
    images_dir: &std::path::Path,
    note_id: i64,
    collection_id: i64,
    display_order: Option<i64>,
) -> Result<(), DbError> {
    let tx = conn.transaction().map_err(classify)?;
    tx.execute("DELETE FROM banknotes WHERE id = ?1", params![note_id])
        .map_err(classify)?;
    if let Some(order) = display_order {
        tx.execute(
            "UPDATE banknotes
             SET display_order = display_order - 1, updated_at = datetime('now')
             WHERE collection_id = ?1 AND display_order > ?2",
            params![collection_id, order],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    remove_managed_note_images(images_dir, note_id);
    Ok(())
}

pub(super) fn reorder_notes_row(
    conn: &mut Connection,
    ids: &[i64],
    collection_id: i64,
) -> Result<Vec<Note>, DbError> {
    const MESSAGE: &str = "Reorder request must include every note exactly once.";
    let existing: Vec<i64> = list_notes(conn, collection_id)?
        .iter()
        .map(|note| note.id)
        .collect();
    let unique: HashSet<i64> = ids.iter().copied().collect();
    if ids.is_empty() || ids.len() != existing.len() || unique.len() != ids.len() {
        return Err(DbError::Failed(MESSAGE.to_owned()));
    }
    if existing.iter().any(|id| !unique.contains(id)) {
        return Err(DbError::Failed(MESSAGE.to_owned()));
    }
    let tx = conn.transaction().map_err(classify)?;
    for (index, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE banknotes
             SET display_order = ?1, updated_at = datetime('now')
             WHERE id = ?2",
            params![(index + 1) as i64, id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    list_notes(conn, collection_id)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MoveMode {
    Start,
    End,
    Before,
    After,
}

impl MoveMode {
    pub(super) fn parse(raw: Option<&Value>) -> Option<Self> {
        match raw.and_then(Value::as_str) {
            Some("start") => Some(Self::Start),
            Some("end") => Some(Self::End),
            Some("before") => Some(Self::Before),
            Some("after") => Some(Self::After),
            _ => None,
        }
    }
}

/// The target collection's order with `moving_ids` spliced in at the requested
/// Position. The group keeps the order it was given, so a bulk move preserves
/// the selection's relative order as the collector saw it. An unknown reference
/// falls back to appending, exactly like Node.
fn insertion_order(
    target_ids: &[i64],
    mode: MoveMode,
    reference_id: Option<i64>,
    moving_ids: &[i64],
) -> Vec<i64> {
    let mut next_order: Vec<i64> = Vec::with_capacity(target_ids.len() + moving_ids.len());
    match mode {
        MoveMode::Start => {
            next_order.extend(moving_ids.iter().copied());
            next_order.extend(target_ids.iter().copied());
        }
        MoveMode::End => {
            next_order.extend(target_ids.iter().copied());
            next_order.extend(moving_ids.iter().copied());
        }
        MoveMode::Before | MoveMode::After => {
            let position = reference_id.and_then(|reference| {
                target_ids
                    .iter()
                    .position(|id| *id == reference)
                    .map(|index| {
                        if mode == MoveMode::Before {
                            index
                        } else {
                            index + 1
                        }
                    })
            });
            match position {
                None => {
                    next_order.extend(target_ids.iter().copied());
                    next_order.extend(moving_ids.iter().copied());
                }
                Some(index) => {
                    next_order.extend(target_ids[..index].iter().copied());
                    next_order.extend(moving_ids.iter().copied());
                    next_order.extend(target_ids[index..].iter().copied());
                }
            }
        }
    }
    next_order
}

/// Moves several notes into another collection in one transaction: the group
/// keeps `note_ids`' order, every note re-attaches its tags to the target
/// scope, and the source closes its gaps. Any bad id rejects the whole move
/// and leaves both collections untouched.
pub(super) fn move_notes_row(
    conn: &mut Connection,
    note_ids: &[i64],
    source_collection_id: i64,
    target_collection_id: i64,
    mode: MoveMode,
    reference_id: Option<i64>,
) -> Result<Vec<Note>, DbError> {
    if source_collection_id == target_collection_id {
        return Err(DbError::Failed(
            "Notes are already in this collection.".to_owned(),
        ));
    }
    let source_notes = list_notes(conn, source_collection_id)?;
    let source_by_id: HashMap<i64, &Note> =
        source_notes.iter().map(|note| (note.id, note)).collect();
    let mut seen = HashSet::with_capacity(note_ids.len());
    let mut tag_names_by_note: Vec<(i64, Vec<String>)> = Vec::with_capacity(note_ids.len());
    for note_id in note_ids {
        if !seen.insert(*note_id) {
            return Err(DbError::Failed(
                "Each note can only be moved once.".to_owned(),
            ));
        }
        let note = source_by_id
            .get(note_id)
            .ok_or_else(|| DbError::Failed("Note not found.".to_owned()))?;
        tag_names_by_note.push((
            *note_id,
            note.tags.iter().map(|tag| tag.name.clone()).collect(),
        ));
    }

    let target_ids: Vec<i64> = list_notes(conn, target_collection_id)?
        .iter()
        .map(|note| note.id)
        .collect();
    let next_order = insertion_order(&target_ids, mode, reference_id, note_ids);
    // The source keeps its order with the moved rows removed.
    let remaining_source: Vec<i64> = source_notes
        .iter()
        .map(|note| note.id)
        .filter(|id| !seen.contains(id))
        .collect();

    let tx = conn.transaction().map_err(classify)?;
    for note_id in note_ids {
        tx.execute(
            "UPDATE banknotes
             SET collection_id = ?1, updated_at = datetime('now')
             WHERE id = ?2",
            params![target_collection_id, note_id],
        )
        .map_err(classify)?;
    }
    for (index, id) in next_order.iter().enumerate() {
        tx.execute(
            "UPDATE banknotes
             SET display_order = ?1, updated_at = datetime('now')
             WHERE id = ?2",
            params![(index + 1) as i64, id],
        )
        .map_err(classify)?;
    }
    for (index, id) in remaining_source.iter().enumerate() {
        tx.execute(
            "UPDATE banknotes
             SET display_order = ?1, updated_at = datetime('now')
             WHERE id = ?2",
            params![(index + 1) as i64, id],
        )
        .map_err(classify)?;
    }
    for (note_id, tag_names) in &tag_names_by_note {
        replace_note_tags(&tx, *note_id, tag_names, target_collection_id)?;
    }
    tx.commit().map_err(classify)?;

    let mut moved = Vec::with_capacity(note_ids.len());
    for note_id in note_ids {
        let note = get_note_in_collection(conn, *note_id, target_collection_id)?
            .ok_or_else(|| DbError::Failed("Note not found.".to_owned()))?;
        moved.push(note);
    }
    Ok(moved)
}

#[cfg(test)]
mod tests {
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
            let payload =
                sanitize_payload(&json!({ "scraped_data": falsy })).expect("falsy sanitizes");
            assert_eq!(payload.scraped_data, None, "{falsy}");
        }
        let payload =
            sanitize_payload(&json!({ "scraped_data": "{\"a\":1}" })).expect("string parses");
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
}

#[cfg(test)]
mod coverage_tests {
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
}
