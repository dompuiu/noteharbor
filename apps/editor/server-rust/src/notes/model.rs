//! Note and Tag row shapes plus the reads that build them.

use std::collections::HashMap;

use rusqlite::{params, Connection};
use serde::Serialize;
use serde_json::Value;

use crate::{
    db::{classify, DbError},
    images::{self, ImageRecord},
};

// ---------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------

/// One tag row: `{ id, name }`, ordered `name COLLATE NOCASE`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Tag {
    pub id: i64,
    pub name: String,
}

/// One note row: `noteFields` verbatim (nullable columns stay nullable) plus
/// parsed `scraped_data`, normalized `images`, and its `tags`.
#[derive(Debug, Clone, Serialize)]
pub struct Note {
    pub id: i64,
    pub collection_id: i64,
    pub display_order: Option<i64>,
    pub denomination: Option<String>,
    pub issue_date: Option<String>,
    pub catalog_number: Option<String>,
    pub grading_company: Option<String>,
    pub grade: Option<String>,
    pub watermark: Option<String>,
    pub serial: Option<String>,
    pub url: Option<String>,
    pub notes: Option<String>,
    pub owned: bool,
    pub scraped_data: Option<Value>,
    pub images: Vec<ImageRecord>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
    pub tags: Vec<Tag>,
}

const NOTE_FIELDS: &str = "id,
    collection_id,
    display_order,
    denomination,
    issue_date,
    catalog_number,
    grading_company,
    grade,
    watermark,
    serial,
    url,
    notes,
    scraped_data,
    images,
    created_at,
    updated_at,
    owned";

pub(super) fn parse_json_text(value: Option<String>) -> Value {
    match value {
        None => Value::Null,
        Some(text) if text.trim().is_empty() => Value::Null,
        Some(text) => serde_json::from_str(&text).unwrap_or(Value::Null),
    }
}

fn map_note(row: &rusqlite::Row<'_>) -> rusqlite::Result<Note> {
    let scraped_raw: Option<String> = row.get(12)?;
    let images_raw: Option<String> = row.get(13)?;
    let scraped = parse_json_text(scraped_raw);
    Ok(Note {
        id: row.get(0)?,
        collection_id: row.get(1)?,
        display_order: row.get(2)?,
        denomination: row.get(3)?,
        issue_date: row.get(4)?,
        catalog_number: row.get(5)?,
        grading_company: row.get(6)?,
        grade: row.get(7)?,
        watermark: row.get(8)?,
        serial: row.get(9)?,
        url: row.get(10)?,
        notes: row.get(11)?,
        scraped_data: if scraped.is_null() {
            None
        } else {
            Some(scraped)
        },
        images: images::normalize_images(&parse_json_text(images_raw)),
        created_at: row.get(14)?,
        updated_at: row.get(15)?,
        owned: row.get::<_, i64>(16)? != 0,
        tags: Vec::new(),
    })
}

/// `buildTagMap`: every note's tags in one query, `ORDER BY name NOCASE`.
pub(super) fn tag_map(
    conn: &Connection,
    collection_id: Option<i64>,
) -> Result<HashMap<i64, Vec<Tag>>, DbError> {
    let sql = match collection_id {
        Some(_) => {
            "SELECT bt.banknote_id, t.id, t.name
             FROM banknote_tags bt
             INNER JOIN tags t ON t.id = bt.tag_id
             INNER JOIN banknotes b ON b.id = bt.banknote_id
             WHERE b.collection_id = ?1
             ORDER BY t.name COLLATE NOCASE ASC"
        }
        None => {
            "SELECT bt.banknote_id, t.id, t.name
             FROM banknote_tags bt
             INNER JOIN tags t ON t.id = bt.tag_id
             ORDER BY t.name COLLATE NOCASE ASC"
        }
    };
    let mut stmt = conn.prepare(sql).map_err(classify)?;
    let rows: Vec<(i64, Tag)> = match collection_id {
        Some(id) => stmt
            .query_map(params![id], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    Tag {
                        id: row.get(1)?,
                        name: row.get(2)?,
                    },
                ))
            })
            .map_err(classify)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(classify)?,
        None => stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    Tag {
                        id: row.get(1)?,
                        name: row.get(2)?,
                    },
                ))
            })
            .map_err(classify)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(classify)?,
    };
    let mut map: HashMap<i64, Vec<Tag>> = HashMap::new();
    for (note_id, tag) in rows {
        map.entry(note_id).or_default().push(tag);
    }
    Ok(map)
}

pub(super) fn attach_tags(mut notes: Vec<Note>, map: &HashMap<i64, Vec<Tag>>) -> Vec<Note> {
    for note in &mut notes {
        note.tags = map.get(&note.id).cloned().unwrap_or_default();
    }
    notes
}

/// Every Note whose id is in `ids`, with its tags, in query order.
pub(crate) fn notes_with_tags_by_ids(conn: &Connection, ids: &[i64]) -> Result<Vec<Note>, DbError> {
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
    Ok(attach_tags(rows, &tag_map_by_ids(conn, ids)?))
}

/// Every requested Note's tags in one query, `ORDER BY name NOCASE`.
fn tag_map_by_ids(conn: &Connection, ids: &[i64]) -> Result<HashMap<i64, Vec<Tag>>, DbError> {
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let mut stmt = conn
        .prepare(&format!(
            "SELECT bt.banknote_id, t.id, t.name
             FROM banknote_tags bt
             INNER JOIN tags t ON t.id = bt.tag_id
             WHERE bt.banknote_id IN ({placeholders})
             ORDER BY t.name COLLATE NOCASE ASC"
        ))
        .map_err(classify)?;
    let rows: Vec<(i64, Tag)> = stmt
        .query_map(rusqlite::params_from_iter(ids.iter()), |row| {
            Ok((
                row.get::<_, i64>(0)?,
                Tag {
                    id: row.get(1)?,
                    name: row.get(2)?,
                },
            ))
        })
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let mut map: HashMap<i64, Vec<Tag>> = HashMap::new();
    for (note_id, tag) in rows {
        map.entry(note_id).or_default().push(tag);
    }
    Ok(map)
}

pub(super) fn list_notes(conn: &Connection, collection_id: i64) -> Result<Vec<Note>, DbError> {
    let sql = format!(
        "SELECT {NOTE_FIELDS} FROM banknotes
         WHERE collection_id = ?1
         ORDER BY display_order ASC, id ASC"
    );
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    let notes = stmt
        .query_map(params![collection_id], map_note)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    Ok(attach_tags(notes, &tag_map(conn, Some(collection_id))?))
}

pub(super) fn list_all_notes(conn: &Connection) -> Result<Vec<Note>, DbError> {
    let fields = NOTE_FIELDS
        .split(',')
        .map(|field| format!("n.{}", field.trim()))
        .collect::<Vec<_>>()
        .join(
            ",
    ",
        );
    let sql = format!(
        "SELECT {fields} FROM banknotes n
         JOIN collections c ON c.id = n.collection_id
         ORDER BY c.display_order ASC, c.id ASC, n.display_order ASC, n.id ASC"
    );
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    let notes = stmt
        .query_map([], map_note)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    Ok(attach_tags(notes, &tag_map(conn, None)?))
}

/// Unscoped lookup (mirrors `getNoteById(id)` without a collection).
pub(super) fn get_note(conn: &Connection, id: i64) -> Result<Option<Note>, DbError> {
    let sql = format!("SELECT {NOTE_FIELDS} FROM banknotes WHERE id = ?1");
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    match stmt.query_row(params![id], map_note) {
        Ok(note) => {
            let map = tag_map(conn, None)?;
            Ok(attach_tags(vec![note], &map).into_iter().next())
        }
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

pub(super) fn get_note_in_collection(
    conn: &Connection,
    id: i64,
    collection_id: i64,
) -> Result<Option<Note>, DbError> {
    let sql = format!(
        "SELECT {NOTE_FIELDS} FROM banknotes
         WHERE id = ?1 AND collection_id = ?2"
    );
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    match stmt.query_row(params![id, collection_id], map_note) {
        Ok(note) => {
            let map = tag_map(conn, Some(collection_id))?;
            Ok(attach_tags(vec![note], &map).into_iter().next())
        }
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

fn map_tag(row: &rusqlite::Row<'_>) -> rusqlite::Result<Tag> {
    Ok(Tag {
        id: row.get(0)?,
        name: row.get(1)?,
    })
}

pub(super) fn list_tags(conn: &Connection, collection_id: i64) -> Result<Vec<Tag>, DbError> {
    let mut stmt = conn
        .prepare(
            "SELECT DISTINCT t.id, t.name
             FROM tags t
             INNER JOIN banknote_tags bt ON bt.tag_id = t.id
             INNER JOIN banknotes b ON b.id = bt.banknote_id
             WHERE t.collection_id = ?1
               AND b.collection_id = ?1
             ORDER BY t.name COLLATE NOCASE ASC",
        )
        .map_err(classify)?;
    let rows = stmt
        .query_map(params![collection_id], map_tag)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify);
    rows
}
