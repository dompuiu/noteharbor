//! Row shapes and the Showcase CRUD helpers shared by every slice.
//!
//! The wire shapes (`Showcase`, `Category`, `ShowcaseNode`), the raw
//! `showcase_nodes` row, and the showcase queries live here. Slices above use
//! them; nothing else may query `showcases` directly.

use std::collections::{HashMap, HashSet};

use rusqlite::{Connection, Row, params};
use serde::Serialize;
use serde_json::Value;

use crate::{
    db::{DbError, classify},
    notes::{Note, node_string},
};

#[derive(Debug, Clone, Serialize)]
pub struct Showcase {
    pub id: i64,
    pub name: String,
    pub display_order: Option<i64>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
    pub note_count: i64,
    pub entry_count: i64,
    pub owned_count: i64,
    pub catalog_entry_count: i64,
    pub required_collection_ids: Vec<i64>,
    /// The pool labels this Showcase places. A duplicate target that already
    /// carries the source label is disabled before the request is sent.
    pub category_ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
    /// How many Showcases place this label. Zero means the pool may delete it.
    pub showcase_count: i64,
}

/// The five catalog metadata fields a Catalog entry carries on its node.
/// They are meaningful only for `catalog_entry`; absent values serialize as
/// empty strings so the wire shape stays five strings.
#[derive(Debug, Clone, Default, Serialize)]
pub struct CatalogEntry {
    pub catalog_number: String,
    pub denomination: String,
    pub issue_date: String,
    pub source: String,
    pub notes: String,
}

/// A Catalog entry's payload: its own catalog metadata. Flattened into
/// `ShowcaseNode` so only a `catalog_entry` carries it.
#[derive(Debug, Clone, Serialize)]
pub struct CatalogEntryPayload {
    pub entry: CatalogEntry,
}

#[derive(Debug, Clone, Serialize)]
pub struct ShowcaseNode {
    pub id: i64,
    pub node_type: String,
    pub name: Option<String>,
    pub category_id: Option<i64>,
    pub parent_node_id: Option<i64>,
    pub note_id: Option<i64>,
    pub cover_note_id: Option<i64>,
    pub position: Option<i64>,
    pub note: Option<Note>,
    pub cover_note: Option<Note>,
    /// The Note's sibling count. Present only on a Note node; a Catalog entry
    /// never carries it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sibling_count: Option<usize>,
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    pub catalog: Option<CatalogEntryPayload>,
    pub children: Vec<ShowcaseNode>,
}

/// Raw placement row (includes `showcase_id` for parent validation).
pub(crate) struct NodeRow {
    pub(crate) id: i64,
    pub(crate) showcase_id: i64,
    pub(crate) parent_node_id: Option<i64>,
    pub(crate) node_type: String,
    pub(crate) category_id: Option<i64>,
    pub(crate) name: Option<String>,
    pub(crate) note_id: Option<i64>,
    pub(crate) cover_note_id: Option<i64>,
    pub(crate) position: Option<i64>,
    pub(crate) catalog_number: Option<String>,
    pub(crate) denomination: Option<String>,
    pub(crate) issue_date: Option<String>,
    pub(crate) source: Option<String>,
    pub(crate) notes: Option<String>,
}

pub(crate) fn map_node_row(row: &Row<'_>) -> rusqlite::Result<NodeRow> {
    Ok(NodeRow {
        id: row.get(0)?,
        showcase_id: row.get(1)?,
        parent_node_id: row.get(2)?,
        node_type: row.get(3)?,
        category_id: row.get(4)?,
        note_id: row.get(5)?,
        cover_note_id: row.get(6)?,
        position: row.get(7)?,
        name: row.get(8)?,
        catalog_number: row.get(9)?,
        denomination: row.get(10)?,
        issue_date: row.get(11)?,
        source: row.get(12)?,
        notes: row.get(13)?,
    })
}

const NODE_SELECT: &str = "SELECT
        showcase_nodes.id,
        showcase_nodes.showcase_id,
        showcase_nodes.parent_node_id,
        showcase_nodes.node_type,
        showcase_nodes.category_id,
        showcase_nodes.note_id,
        showcase_nodes.cover_note_id,
        showcase_nodes.position,
        CASE
          WHEN showcase_nodes.node_type = 'category' THEN categories.name
          ELSE showcase_nodes.name
        END AS name,
        showcase_nodes.catalog_number,
        showcase_nodes.denomination,
        showcase_nodes.issue_date,
        showcase_nodes.source,
        showcase_nodes.notes
      FROM showcase_nodes
      LEFT JOIN categories ON categories.id = showcase_nodes.category_id";

/// One node row, or every node of a Showcase, sharing the same 14 columns.
pub(crate) fn node_rows_sql(tail: &str) -> String {
    format!("{NODE_SELECT}\n      {tail}")
}

pub(crate) const LIST_NODES_TAIL: &str =
    "WHERE showcase_nodes.showcase_id = ?1
      ORDER BY showcase_nodes.position ASC, showcase_nodes.id ASC";

// ---------------------------------------------------------------------------
// Small helpers (mirror `db.js`)
// ---------------------------------------------------------------------------

/// Trim + collapse internal whitespace runs.
pub fn normalize_name(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Route-level trim (`String(value ?? '').trim()` semantics via `node_string`,
/// which carries the JS `String()` fidelity for arrays/objects).
pub(crate) fn route_name(value: Option<&Value>) -> String {
    value.map(node_string).unwrap_or_default().trim().to_owned()
}

pub(crate) fn is_unique_violation(error: &rusqlite::Error) -> bool {
    error.to_string().contains("UNIQUE constraint failed")
}

fn map_showcase(
    row: &Row<'_>,
    required: Vec<i64>,
    category_ids: Vec<i64>,
) -> rusqlite::Result<Showcase> {
    let note_count: i64 = row.get(5)?;
    let catalog_entry_count: i64 = row.get(6)?;
    Ok(Showcase {
        id: row.get(0)?,
        name: row.get(1)?,
        display_order: row.get(2)?,
        created_at: row.get(3)?,
        updated_at: row.get(4)?,
        // A catalog Showcase counts every presentable position: note leaves
        // plus Catalog entries.
        note_count,
        entry_count: note_count + catalog_entry_count,
        owned_count: row.get(7)?,
        catalog_entry_count,
        required_collection_ids: required,
        category_ids,
    })
}

/// `owned_count`: the owned positions in a Showcase — a note leaf whose Note is
/// owned. A Catalog entry is a planned position and never adds to it.
const OWNED_COUNT_SQL: &str = "(SELECT COUNT(*) FROM showcase_nodes owned_nodes
          WHERE owned_nodes.showcase_id = showcases.id
            AND owned_nodes.node_type = 'note' AND EXISTS (
                 SELECT 1 FROM banknotes owned_note
                 WHERE owned_note.id = owned_nodes.note_id AND owned_note.owned = 1)
            ) AS owned_count";

fn required_map(conn: &Connection) -> Result<HashMap<i64, Vec<i64>>, DbError> {
    let mut stmt = conn
        .prepare(
            "SELECT showcase_nodes.showcase_id AS showcase_id, banknotes.collection_id AS collection_id
             FROM showcase_nodes
             INNER JOIN banknotes ON banknotes.id = showcase_nodes.note_id
             WHERE showcase_nodes.note_id IS NOT NULL
             UNION
             SELECT showcase_nodes.showcase_id AS showcase_id, banknotes.collection_id AS collection_id
             FROM showcase_nodes
             INNER JOIN banknotes ON banknotes.id = showcase_nodes.cover_note_id
             WHERE showcase_nodes.cover_note_id IS NOT NULL
             ORDER BY showcase_id ASC, collection_id ASC",
        )
        .map_err(classify)?;
    let rows = stmt
        .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?)))
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let mut map: HashMap<i64, Vec<i64>> = HashMap::new();
    for (showcase_id, collection_id) in rows {
        let list = map.entry(showcase_id).or_default();
        if !list.contains(&collection_id) {
            list.push(collection_id);
        }
    }
    Ok(map)
}

/// The pool labels each Showcase places, for the duplicate dialog's disabled
/// targets. One query for the whole list, like `required_map`.
fn placed_categories_map(conn: &Connection) -> Result<HashMap<i64, Vec<i64>>, DbError> {
    let mut stmt = conn
        .prepare(
            "SELECT DISTINCT showcase_id, category_id
             FROM showcase_nodes
             WHERE node_type = 'category' AND category_id IS NOT NULL
             ORDER BY showcase_id ASC, category_id ASC",
        )
        .map_err(classify)?;
    let rows = stmt
        .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?)))
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let mut map: HashMap<i64, Vec<i64>> = HashMap::new();
    for (showcase_id, category_id) in rows {
        map.entry(showcase_id).or_default().push(category_id);
    }
    Ok(map)
}

/// The Showcase row's count columns, shared by the list and the single read.
/// `tail` supplies the `ORDER BY`/`WHERE` clause.
fn showcase_rows_sql(tail: &str) -> String {
    format!(
        "SELECT
        showcases.id,
        showcases.name,
        showcases.display_order,
        showcases.created_at,
        showcases.updated_at,
        (SELECT COUNT(*) FROM showcase_nodes
          WHERE showcase_nodes.showcase_id = showcases.id
            AND showcase_nodes.node_type = 'note') AS note_count,
        (SELECT COUNT(*) FROM showcase_nodes
          WHERE showcase_nodes.showcase_id = showcases.id
            AND showcase_nodes.node_type = 'catalog_entry') AS catalog_entry_count,
        {OWNED_COUNT_SQL}
      FROM showcases
      {tail}"
    )
}

pub(crate) fn list_showcases(conn: &Connection) -> Result<Vec<Showcase>, DbError> {
    let required = required_map(conn)?;
    let placed = placed_categories_map(conn)?;
    let mut stmt = conn
        .prepare(&showcase_rows_sql("ORDER BY display_order ASC, id ASC"))
        .map_err(classify)?;
    let rows = stmt
        .query_map([], |row| {
            let id: i64 = row.get(0)?;
            let list = required.get(&id).cloned().unwrap_or_default();
            let category_ids = placed.get(&id).cloned().unwrap_or_default();
            map_showcase(row, list, category_ids)
        })
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    Ok(rows)
}

pub(crate) fn get_showcase(conn: &Connection, id: i64) -> Result<Option<Showcase>, DbError> {
    let required = required_map(conn)?;
    let placed = placed_categories_map(conn)?;
    let mut stmt = conn
        .prepare(&showcase_rows_sql("WHERE id = ?1"))
        .map_err(classify)?;
    match stmt.query_row(params![id], |row| {
        let list = required.get(&id).cloned().unwrap_or_default();
        let category_ids = placed.get(&id).cloned().unwrap_or_default();
        map_showcase(row, list, category_ids)
    }) {
        Ok(showcase) => Ok(Some(showcase)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

pub(crate) fn showcase_exists(conn: &Connection, id: i64) -> Result<bool, DbError> {
    let mut stmt = conn
        .prepare("SELECT id FROM showcases WHERE id = ?1")
        .map_err(classify)?;
    match stmt.query_row(params![id], |_| Ok(())) {
        Ok(()) => Ok(true),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(false),
        Err(error) => Err(classify(error)),
    }
}

pub(crate) fn ensure_showcase(conn: &Connection, id: i64) -> Result<(), DbError> {
    if !showcase_exists(conn, id)? {
        return Err(DbError::Failed("Showcase not found.".to_owned()));
    }
    Ok(())
}

fn next_default_showcase_name(conn: &Connection) -> Result<String, DbError> {
    let taken: HashSet<String> = list_showcases(conn)?
        .iter()
        .map(|showcase| showcase.name.to_lowercase())
        .collect();
    if !taken.contains("showcase") {
        return Ok("Showcase".to_owned());
    }
    let mut suffix = 2;
    while taken.contains(&format!("showcase {suffix}")) {
        suffix += 1;
    }
    Ok(format!("Showcase {suffix}"))
}

pub fn create_showcase(
    conn: &mut Connection,
    name: &str,
) -> Result<Showcase, DbError> {
    let normalized = normalize_name(name);
    let final_name = if normalized.is_empty() {
        next_default_showcase_name(conn)?
    } else {
        normalized
    };
    match conn.execute(
        "INSERT INTO showcases (name, display_order, created_at, updated_at)
         VALUES (?1, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM showcases), datetime('now'), datetime('now'))",
        params![final_name],
    ) {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => {
            return Err(DbError::Failed(
                "A showcase with this name already exists.".to_owned(),
            ));
        }
        Err(error) => return Err(classify(error)),
    }
    let id = conn.last_insert_rowid();
    get_showcase(conn, id)?.ok_or_else(|| DbError::Failed("Showcase not found.".to_owned()))
}

pub fn rename_showcase(
    conn: &mut Connection,
    id: i64,
    name: &str,
) -> Result<Showcase, DbError> {
    let normalized = normalize_name(name);
    if normalized.is_empty() {
        return Err(DbError::Failed("Showcase name is required.".to_owned()));
    }
    if get_showcase(conn, id)?.is_none() {
        return Err(DbError::Failed("Showcase not found.".to_owned()));
    }
    match conn.execute(
        "UPDATE showcases SET name = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![normalized, id],
    ) {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => {
            return Err(DbError::Failed(
                "A showcase with this name already exists.".to_owned(),
            ));
        }
        Err(error) => return Err(classify(error)),
    }
    get_showcase(conn, id)?.ok_or_else(|| DbError::Failed("Showcase not found.".to_owned()))
}

pub fn delete_showcase(conn: &mut Connection, id: i64) -> Result<(), DbError> {
    if get_showcase(conn, id)?.is_none() {
        return Err(DbError::Failed("Showcase not found.".to_owned()));
    }
    conn.execute("DELETE FROM showcases WHERE id = ?1", params![id])
        .map_err(classify)?;
    Ok(())
}

fn assert_full_permutation(current: &[i64], requested: &[i64], message: &str) -> Result<(), DbError> {
    // Reject partial, duplicated, foreign, or non-positive lists.
    if requested.len() != current.len()
        || requested.iter().any(|id| *id <= 0)
        || HashSet::<i64>::from_iter(requested.iter().copied()).len() != requested.len()
        || current.iter().any(|id| !requested.contains(id))
    {
        return Err(DbError::Failed(message.to_owned()));
    }
    Ok(())
}

pub fn reorder_showcases(conn: &mut Connection, ids: &[i64]) -> Result<Vec<Showcase>, DbError> {
    const MESSAGE: &str = "Reorder request must include every showcase exactly once.";
    if ids.is_empty() {
        return Err(DbError::Failed(MESSAGE.to_owned()));
    }
    let existing: Vec<i64> = list_showcases(conn)?.iter().map(|row| row.id).collect();
    // `Number(x)` is NaN (non-positive here): it can never join the
    // permutation, so the reorder fails exactly like Node's membership check.
    assert_full_permutation(&existing, ids, MESSAGE)?;
    let tx = conn.transaction().map_err(classify)?;
    for (index, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE showcases SET display_order = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![(index + 1) as i64, id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    list_showcases(conn)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn name_normalization_collapses_whitespace() {
        assert_eq!(normalize_name("  Themes   and  more "), "Themes and more");
        assert_eq!(normalize_name("   "), "");
    }

    #[test]
    fn full_permutation_rejects_partial_and_foreign() {
        assert!(assert_full_permutation(&[1, 2], &[1, 2], "x").is_ok());
        assert!(assert_full_permutation(&[1, 2], &[1], "x").is_err());
        assert!(assert_full_permutation(&[1, 2], &[1, 1], "x").is_err());
        assert!(assert_full_permutation(&[1, 2], &[1, 3], "x").is_err());
        assert!(assert_full_permutation(&[1, 2], &[], "x").is_err());
    }
}
