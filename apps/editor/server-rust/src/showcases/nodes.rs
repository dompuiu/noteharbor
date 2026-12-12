//! The Showcase node tree: placement rules, tree building with embedded
//! Notes, node reorder/rename/cover/delete, duplication, and moving a node.

use std::collections::{HashMap, HashSet};

use rusqlite::{Connection, params};
use serde_json::Value;

use super::{
    categories::{
        CATEGORY_ALREADY_PLACED, create_category, get_category,
        set_category_placement_label,
    },
    model::{
        CatalogEntry, CatalogEntryPayload, LIST_NODES_TAIL, NodeRow, ShowcaseNode,
        ensure_showcase, is_unique_violation, map_node_row, node_rows_sql, normalize_name,
        route_name,
    },
};
use crate::{
    db::{DbError, classify},
    js_number,
    notes::{NOTE_FIELDS, Note, Tag, map_note, node_string, sibling_counts},
};

// ---------------------------------------------------------------------------
// Notes embedded in the tree (full `rowToNote` shapes with tags)
// ---------------------------------------------------------------------------

fn fetch_notes(conn: &Connection, ids: &[i64]) -> Result<HashMap<i64, Note>, DbError> {
    if ids.is_empty() {
        return Ok(HashMap::new());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!("SELECT {NOTE_FIELDS} FROM banknotes WHERE id IN ({placeholders})");
    let mut stmt = conn.prepare(&sql).map_err(classify)?;
    let rows = stmt
        .query_map(rusqlite::params_from_iter(ids.iter()), map_note)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    // Every note's tags in one query, `ORDER BY name NOCASE`.
    let mut tag_stmt = conn
        .prepare(&format!(
            "SELECT bt.banknote_id, t.id, t.name
             FROM banknote_tags bt
             INNER JOIN tags t ON t.id = bt.tag_id
             WHERE bt.banknote_id IN ({placeholders})
             ORDER BY t.name COLLATE NOCASE ASC"
        ))
        .map_err(classify)?;
    let tag_rows: Vec<(i64, Tag)> = tag_stmt
        .query_map(rusqlite::params_from_iter(ids.iter()), |row| {
            Ok((row.get::<_, i64>(0)?, Tag { id: row.get(1)?, name: row.get(2)? }))
        })
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let mut tag_map: HashMap<i64, Vec<Tag>> = HashMap::new();
    for (note_id, tag) in tag_rows {
        tag_map.entry(note_id).or_default().push(tag);
    }
    let mut out = HashMap::new();
    for mut note in rows {
        note.tags = tag_map.remove(&note.id).unwrap_or_default();
        out.insert(note.id, note);
    }
    Ok(out)
}

fn note_exists(conn: &Connection, id: i64) -> Result<bool, DbError> {
    let mut stmt = conn
        .prepare("SELECT id FROM banknotes WHERE id = ?1")
        .map_err(classify)?;
    match stmt.query_row(params![id], |_| Ok(())) {
        Ok(()) => Ok(true),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(false),
        Err(error) => Err(classify(error)),
    }
}

// ---------------------------------------------------------------------------
// Node tree
// ---------------------------------------------------------------------------

fn node_from_row(
    row: NodeRow,
    notes: &HashMap<i64, Note>,
    counts: &HashMap<i64, usize>,
) -> ShowcaseNode {
    // Only a catalog_entry carries the catalog payload; every other node kind
    // omits it from the wire.
    let is_entry = row.node_type == "catalog_entry";
    let is_note = row.node_type == "note";
    ShowcaseNode {
        id: row.id,
        node_type: row.node_type,
        name: row.name,
        category_id: row.category_id,
        parent_node_id: row.parent_node_id,
        note_id: row.note_id,
        cover_note_id: row.cover_note_id,
        position: row.position,
        note: row.note_id.and_then(|id| notes.get(&id).cloned()),
        cover_note: row.cover_note_id.and_then(|id| notes.get(&id).cloned()),
        sibling_count: is_note.then(|| {
            row.note_id
                .and_then(|id| counts.get(&id).copied())
                .unwrap_or(0)
        }),
        catalog: is_entry.then(|| CatalogEntryPayload {
            entry: CatalogEntry {
                catalog_number: row.catalog_number.unwrap_or_default(),
                denomination: row.denomination.unwrap_or_default(),
                issue_date: row.issue_date.unwrap_or_default(),
                source: row.source.unwrap_or_default(),
                notes: row.notes.unwrap_or_default(),
            },
        }),
        children: Vec::new(),
    }
}

fn build_tree(
    rows: Vec<NodeRow>,
    notes: &HashMap<i64, Note>,
    counts: &HashMap<i64, usize>,
) -> Vec<ShowcaseNode> {
    let mut by_id: HashMap<i64, ShowcaseNode> = HashMap::new();
    let mut parents: HashMap<i64, Option<i64>> = HashMap::new();
    let mut order: Vec<i64> = Vec::new();
    for row in rows {
        let id = row.id;
        order.push(id);
        parents.insert(id, row.parent_node_id);
        by_id.insert(id, node_from_row(row, notes, counts));
    }
    // Rows arrive ordered `position, id`; appending in that order keeps every
    // sibling group ordered without a second sort.
    let mut child_ids: HashMap<i64, Vec<i64>> = HashMap::new();
    let mut roots: Vec<i64> = Vec::new();
    for id in &order {
        match parents[id] {
            Some(parent) if by_id.contains_key(&parent) => {
                child_ids.entry(parent).or_default().push(*id);
            }
            _ => roots.push(*id),
        }
    }
    fn nest(
        id: i64,
        by_id: &mut HashMap<i64, ShowcaseNode>,
        child_ids: &HashMap<i64, Vec<i64>>,
    ) -> Option<ShowcaseNode> {
        let mut node = by_id.remove(&id)?;
        if let Some(children) = child_ids.get(&id) {
            for child in children {
                if let Some(nested) = nest(*child, by_id, child_ids) {
                    node.children.push(nested);
                }
            }
        }
        Some(node)
    }
    let mut nodes_by_id = by_id;
    roots
        .into_iter()
        .filter_map(|id| nest(id, &mut nodes_by_id, &child_ids))
        .collect()
}

pub(crate) fn get_tree(conn: &Connection, showcase_id: i64) -> Result<Vec<ShowcaseNode>, DbError> {
    let mut stmt = conn
        .prepare(&node_rows_sql(LIST_NODES_TAIL))
        .map_err(classify)?;
    let rows = stmt
        .query_map(params![showcase_id], map_node_row)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let wanted: Vec<i64> = rows
        .iter()
        .flat_map(|row| [row.note_id, row.cover_note_id])
        .flatten()
        .collect();
    let notes = fetch_notes(conn, &wanted)?;
    let counts = sibling_counts(conn)?;
    Ok(build_tree(rows, &notes, &counts))
}

pub(crate) fn get_node(conn: &Connection, id: i64) -> Result<Option<ShowcaseNode>, DbError> {
    let mut stmt = conn
        .prepare(&node_rows_sql("WHERE showcase_nodes.id = ?1"))
        .map_err(classify)?;
    let row = match stmt.query_row(params![id], map_node_row) {
        Ok(row) => row,
        Err(rusqlite::Error::QueryReturnedNoRows) => return Ok(None),
        Err(error) => return Err(classify(error)),
    };
    let wanted: Vec<i64> = [row.note_id, row.cover_note_id]
        .into_iter()
        .flatten()
        .collect();
    let notes = fetch_notes(conn, &wanted)?;
    let counts = if row.node_type == "note" {
        sibling_counts(conn)?
    } else {
        HashMap::new()
    };
    Ok(Some(node_from_row(row, &notes, &counts)))
}

fn next_position(
    conn: &Connection,
    showcase_id: i64,
    parent_node_id: Option<i64>,
) -> Result<i64, DbError> {
    let mut stmt = conn
        .prepare(
            "SELECT COALESCE(MAX(position), 0) + 1 AS value
             FROM showcase_nodes
             WHERE showcase_id = ?1 AND parent_node_id IS ?2",
        )
        .map_err(classify)?;
    stmt.query_row(params![showcase_id, parent_node_id], |row| row.get(0))
        .map_err(classify)
}

#[allow(clippy::too_many_arguments)]
fn insert_node(
    conn: &Connection,
    showcase_id: i64,
    parent_node_id: Option<i64>,
    node_type: &str,
    category_id: Option<i64>,
    name: Option<&str>,
    note_id: Option<i64>,
    position: i64,
) -> Result<i64, DbError> {
    conn.execute(
        "INSERT INTO showcase_nodes (
           showcase_id, parent_node_id, node_type, category_id, name,
           note_id, cover_note_id, position, created_at, updated_at
         )
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL, ?7, datetime('now'), datetime('now'))",
        params![showcase_id, parent_node_id, node_type, category_id, name, note_id, position],
    )
    .map_err(classify)?;
    Ok(conn.last_insert_rowid())
}

pub(crate) fn get_node_row(conn: &Connection, id: i64) -> Result<Option<NodeRow>, DbError> {
    let mut stmt = conn
        .prepare(&node_rows_sql("WHERE showcase_nodes.id = ?1"))
        .map_err(classify)?;
    match stmt.query_row(params![id], map_node_row) {
        Ok(row) => Ok(Some(row)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

/// Category placement: top level only, by id or by name (get-or-create).
fn add_category_placement(
    conn: &mut Connection,
    showcase_id: i64,
    body: &Value,
) -> Result<ShowcaseNode, DbError> {
    // Only `parent_id` triggers the top-level rule, exactly like Node.
    if body.get("parent_id").is_some_and(|value| !value.is_null()) {
        return Err(DbError::Failed(
            "A category is placed at the top level.".to_owned(),
        ));
    }
    let category = if body.get("category_id").is_some_and(|value| !value.is_null()) {
        let raw = body.get("category_id");
        let Some(category_id) = raw.and_then(js_number) else {
            return Err(DbError::Failed("Category not found.".to_owned()));
        };
        match get_category(conn, category_id)? {
            Some(category) => category,
            None => return Err(DbError::Failed("Category not found.".to_owned())),
        }
    } else {
        create_category(conn, &route_name(body.get("name")))?
    };
    let position = next_position(conn, showcase_id, None)?;
    let node_id = match insert_node(
        conn,
        showcase_id,
        None,
        "category",
        Some(category.id),
        None,
        None,
        position,
    ) {
        Ok(id) => id,
        Err(DbError::Failed(message)) if message.contains("UNIQUE constraint failed") => {
            return Err(DbError::Failed(
                CATEGORY_ALREADY_PLACED.to_owned(),
            ));
        }
        Err(error) => {
            if error.user_message().contains("UNIQUE constraint failed") {
                return Err(DbError::Failed(
                    CATEGORY_ALREADY_PLACED.to_owned(),
                ));
            }
            return Err(error);
        }
    };
    get_node(conn, node_id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))
}

/// The source subtree in preorder: the root followed by every descendant,
/// sibling groups ordered `position, id`. Rows arrive already sorted, so
/// grouping them by parent keeps each level's order without a second sort.
fn subtree_rows(conn: &Connection, root: NodeRow) -> Result<Vec<NodeRow>, DbError> {
    let mut stmt = conn
        .prepare(&node_rows_sql(LIST_NODES_TAIL))
        .map_err(classify)?;
    let rows = stmt
        .query_map(params![root.showcase_id], map_node_row)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    let mut by_parent: HashMap<i64, Vec<NodeRow>> = HashMap::new();
    for row in rows {
        if let Some(parent_id) = row.parent_node_id {
            by_parent.entry(parent_id).or_default().push(row);
        }
    }
    fn walk(
        row: NodeRow,
        by_parent: &mut HashMap<i64, Vec<NodeRow>>,
        ordered: &mut Vec<NodeRow>,
    ) {
        let id = row.id;
        ordered.push(row);
        if let Some(children) = by_parent.remove(&id) {
            for child in children {
                walk(child, by_parent, ordered);
            }
        }
    }
    let mut ordered = Vec::new();
    walk(root, &mut by_parent, &mut ordered);
    Ok(ordered)
}

/// Insert one copied node. A label clash that slipped past the pre-check (a
/// stale client, or a category row nested in the source) answers the same
/// conflict message as a direct placement.
fn insert_copied_node(
    conn: &Connection,
    showcase_id: i64,
    row: &NodeRow,
    parent_node_id: Option<i64>,
    position: i64,
) -> Result<i64, DbError> {
    match conn.execute(
        "INSERT INTO showcase_nodes (
           showcase_id, parent_node_id, node_type, category_id, name,
           note_id, cover_note_id, catalog_number, denomination, issue_date,
           source, notes, position, created_at, updated_at
         )
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13,
                 datetime('now'), datetime('now'))",
        params![
            showcase_id,
            parent_node_id,
            row.node_type,
            row.category_id,
            row.name,
            row.note_id,
            row.cover_note_id,
            row.catalog_number,
            row.denomination,
            row.issue_date,
            row.source,
            row.notes,
            position,
        ],
    ) {
        Ok(_) => Ok(conn.last_insert_rowid()),
        Err(error) if is_unique_violation(&error) => Err(DbError::Failed(
            CATEGORY_ALREADY_PLACED.to_owned(),
        )),
        Err(error) => Err(classify(error)),
    }
}

/// Where a copy lands: the chosen parent for a Grouping, or the target's top
/// level for a Category. Each refusal names its own cause so a stale client
/// learns why the copy cannot land.
fn resolve_duplicate_parent(
    conn: &Connection,
    source: &NodeRow,
    target_showcase_id: i64,
    parent_id: Option<i64>,
) -> Result<Option<i64>, DbError> {
    match source.node_type.as_str() {
        "category" => {
            if source.parent_node_id.is_some() {
                return Err(DbError::Failed(
                    "Only a top-level category can be duplicated.".to_owned(),
                ));
            }
            if parent_id.is_some() {
                return Err(DbError::Failed(
                    "A category placement is duplicated at the top level.".to_owned(),
                ));
            }
            // The source Showcase already places the label, so this reads as
            // the same conflict a second placement would.
            if target_showcase_id == source.showcase_id {
                return Err(DbError::Failed(CATEGORY_ALREADY_PLACED.to_owned()));
            }
            Ok(None)
        }
        "grouping" => {
            let Some(parent_id) = parent_id else {
                return Err(DbError::Failed(
                    "A destination parent is required for a grouping.".to_owned(),
                ));
            };
            let Some(parent) = get_node_row(conn, parent_id)? else {
                return Err(DbError::Failed("Parent node not found.".to_owned()));
            };
            if parent.showcase_id != target_showcase_id {
                return Err(DbError::Failed(
                    "The destination parent is not in the target showcase.".to_owned(),
                ));
            }
            if parent.node_type != "category" && parent.node_type != "grouping" {
                return Err(DbError::Failed(
                    "A grouping cannot be duplicated under a note or catalog entry.".to_owned(),
                ));
            }
            Ok(Some(parent_id))
        }
        _ => Err(DbError::Failed(
            "Only categories and groupings can be duplicated.".to_owned(),
        )),
    }
}

/// Copy a Category placement or a Grouping and its whole subtree into another
/// Showcase, inside one transaction. Notes are referenced, never cloned. A
/// Category copy keeps the shared pool label and appends at the target's top
/// level; a Grouping copy appends under the chosen parent and keeps every
/// sibling order below it.
pub(crate) fn duplicate_node(
    conn: &mut Connection,
    node_id: i64,
    target_showcase_id: i64,
    parent_id: Option<i64>,
) -> Result<ShowcaseNode, DbError> {
    let source = get_node_row(conn, node_id)?
        .ok_or_else(|| DbError::Failed("Node not found.".to_owned()))?;
    ensure_showcase(conn, target_showcase_id)?;
    let destination_parent =
        resolve_duplicate_parent(conn, &source, target_showcase_id, parent_id)?;
    let rows = subtree_rows(conn, source)?;
    let tx = conn.transaction().map_err(classify)?;
    let root_position = next_position(&tx, target_showcase_id, destination_parent)?;
    let mut copied: HashMap<i64, i64> = HashMap::with_capacity(rows.len());
    for row in &rows {
        let is_root = row.id == node_id;
        let parent_node_id = if is_root {
            destination_parent
        } else {
            match row.parent_node_id {
                Some(old_parent) => Some(*copied.get(&old_parent).ok_or_else(|| {
                    DbError::Failed("The copied subtree lost a parent.".to_owned())
                })?),
                None => None,
            }
        };
        // The root takes the target's next slot under its new parent; every
        // descendant keeps the position it had under its now-copied parent.
        let position = if is_root {
            root_position
        } else {
            row.position.unwrap_or(0)
        };
        let new_id = insert_copied_node(&tx, target_showcase_id, row, parent_node_id, position)?;
        copied.insert(row.id, new_id);
    }
    let root_id = *copied
        .get(&node_id)
        .ok_or_else(|| DbError::Failed("The copied subtree lost its root.".to_owned()))?;
    tx.commit().map_err(classify)?;
    get_node(conn, root_id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))
}

/// Grouping under a category placement or another grouping.
fn add_grouping(
    conn: &mut Connection,
    showcase_id: i64,
    body: &Value,
) -> Result<ShowcaseNode, DbError> {
    let Some(parent_id) = body.get("parent_id").and_then(js_number) else {
        return Err(DbError::Failed("A parent node is required.".to_owned()));
    };
    if parent_id <= 0 {
        return Err(DbError::Failed("A parent node is required.".to_owned()));
    }
    let parent = get_node_row(conn, parent_id)?;
    let Some(parent) = parent else {
        return Err(DbError::Failed("Parent node not found.".to_owned()));
    };
    if parent.showcase_id != showcase_id {
        return Err(DbError::Failed("Parent node not found.".to_owned()));
    }
    if parent.node_type == "note" {
        return Err(DbError::Failed(
            "A grouping cannot be nested under a note.".to_owned(),
        ));
    }
    let name = normalize_name(&route_name(body.get("name")));
    if name.is_empty() {
        return Err(DbError::Failed("Node name is required.".to_owned()));
    }
    let position = next_position(conn, showcase_id, Some(parent_id))?;
    let node_id = insert_node(
        conn,
        showcase_id,
        Some(parent_id),
        "grouping",
        None,
        Some(&name),
        None,
        position,
    )?;
    get_node(conn, node_id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))
}

/// Resolve the placement parent for notes and Catalog entries: `parent_id`
/// wins unless null, then `parent_node_id`. The row must exist in this
/// Showcase; callers add their own node-type rule.
fn resolve_parent(
    conn: &Connection,
    showcase_id: i64,
    body: &Value,
    missing_message: &str,
) -> Result<NodeRow, DbError> {
    let raw_parent = match body.get("parent_id") {
        Some(value) if !value.is_null() => Some(value),
        _ => body.get("parent_node_id"),
    };
    let Some(parent_value) = raw_parent.filter(|value| !value.is_null()) else {
        return Err(DbError::Failed(missing_message.to_owned()));
    };
    let Some(parent_id) = js_number(parent_value).filter(|id| *id > 0) else {
        return Err(DbError::Failed(
            "A valid parent node is required.".to_owned(),
        ));
    };
    let Some(parent) = get_node_row(conn, parent_id)? else {
        return Err(DbError::Failed("Parent node not found.".to_owned()));
    };
    if parent.showcase_id != showcase_id {
        return Err(DbError::Failed("Parent node not found.".to_owned()));
    }
    Ok(parent)
}

/// Notes batch under one parent, appended in the caller's order.
fn add_notes_batch(
    conn: &mut Connection,
    showcase_id: i64,
    body: &Value,
) -> Result<Vec<ShowcaseNode>, DbError> {
    ensure_showcase(conn, showcase_id)?;
    let parent = resolve_parent(
        conn,
        showcase_id,
        body,
        "A parent node is required for notes.",
    )?;
    let parent_id = parent.id;
    if parent.node_type == "note" {
        return Err(DbError::Failed(
            "A note node cannot hold notes.".to_owned(),
        ));
    }
    let raw_ids = body.get("note_ids").and_then(Value::as_array);
    let Some(raw_ids) = raw_ids else {
        return Err(DbError::Failed("At least one note is required.".to_owned()));
    };
    if raw_ids.is_empty() {
        return Err(DbError::Failed("At least one note is required.".to_owned()));
    }
    let mut note_ids: Vec<i64> = Vec::new();
    let mut seen: HashSet<i64> = HashSet::new();
    for raw in raw_ids {
        let Some(note_id) = js_number(raw) else {
            return Err(DbError::Failed("A valid note id is required.".to_owned()));
        };
        if note_id <= 0 {
            return Err(DbError::Failed("A valid note id is required.".to_owned()));
        }
        if seen.contains(&note_id) {
            continue;
        }
        if !note_exists(conn, note_id)? {
            return Err(DbError::Failed(format!("Note {note_id} was not found.")));
        }
        seen.insert(note_id);
        note_ids.push(note_id);
    }
    if note_ids.is_empty() {
        return Err(DbError::Failed("At least one note is required.".to_owned()));
    }
    let start = next_position(conn, showcase_id, Some(parent_id))?;
    let tx = conn.transaction().map_err(classify)?;
    let mut created: Vec<i64> = Vec::with_capacity(note_ids.len());
    for (index, note_id) in note_ids.iter().enumerate() {
        tx.execute(
            "INSERT INTO showcase_nodes (
               showcase_id, parent_node_id, node_type, category_id, name,
               note_id, cover_note_id, position, created_at, updated_at
             )
             VALUES (?1, ?2, 'note', NULL, NULL, ?3, NULL, ?4, datetime('now'), datetime('now'))",
            params![showcase_id, parent_id, note_id, start + index as i64],
        )
        .map_err(classify)?;
        created.push(tx.last_insert_rowid());
    }
    tx.commit().map_err(classify)?;
    let mut nodes = Vec::with_capacity(created.len());
    for id in created {
        nodes.push(
            get_node(conn, id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))?,
        );
    }
    Ok(nodes)
}

/// The catalog metadata of a Catalog entry, trimmed; empty fields are stored
/// as NULL. The wire shape still reports them as empty strings.
#[derive(Debug, Default)]
struct CatalogEntryValues {
    catalog_number: Option<String>,
    denomination: Option<String>,
    issue_date: Option<String>,
    source: Option<String>,
    notes: Option<String>,
}

/// `{ entry: { catalog_number, denomination, issue_date, source, notes } }` is
/// required and replaced as a whole; a missing or non-object entry is a bad
/// body.
fn parse_catalog_entry(body: &Value) -> Result<CatalogEntryValues, DbError> {
    let Some(entry) = body.get("entry").filter(|value| value.is_object()) else {
        return Err(DbError::Failed(
            "Catalog entry details are required.".to_owned(),
        ));
    };
    let field = |name: &str| {
        let text = route_name(entry.get(name));
        (!text.is_empty()).then_some(text)
    };
    Ok(CatalogEntryValues {
        catalog_number: field("catalog_number"),
        denomination: field("denomination"),
        issue_date: field("issue_date"),
        source: field("source"),
        notes: field("notes"),
    })
}

/// A Catalog entry leaf: its own catalog metadata.
fn add_catalog_entry(
    conn: &mut Connection,
    showcase_id: i64,
    body: &Value,
) -> Result<ShowcaseNode, DbError> {
    ensure_showcase(conn, showcase_id)?;
    let parent = resolve_parent(
        conn,
        showcase_id,
        body,
        "A parent node is required for a catalog entry.",
    )?;
    if parent.node_type != "category" && parent.node_type != "grouping" {
        return Err(DbError::Failed(
            "A catalog entry must sit under a category or grouping.".to_owned(),
        ));
    }
    let parent_id = parent.id;
    let entry = parse_catalog_entry(body)?;
    let position = next_position(conn, showcase_id, Some(parent_id))?;
    conn.execute(
        "INSERT INTO showcase_nodes (
           showcase_id, parent_node_id, node_type, category_id, name,
           note_id, cover_note_id, catalog_number, denomination, issue_date,
           source, notes, position, created_at, updated_at
         )
         VALUES (?1, ?2, 'catalog_entry', NULL, NULL, NULL, NULL,
                 ?3, ?4, ?5, ?6, ?7, ?8, datetime('now'), datetime('now'))",
        params![
            showcase_id,
            parent_id,
            entry.catalog_number,
            entry.denomination,
            entry.issue_date,
            entry.source,
            entry.notes,
            position,
        ],
    )
    .map_err(classify)?;
    let node_id = conn.last_insert_rowid();
    get_node(conn, node_id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))
}

pub(crate) enum AddNodeResult {
    Single(Box<ShowcaseNode>),
    Batch(Vec<ShowcaseNode>),
}

pub(crate) fn add_showcase_node(
    conn: &mut Connection,
    showcase_id: i64,
    body: &Value,
) -> Result<AddNodeResult, DbError> {
    let kind = body
        .get("type")
        .or_else(|| body.get("node_type"))
        .filter(|value| !value.is_null())
        .and_then(Value::as_str)
        .unwrap_or("");
    match kind {
        "category" => add_category_placement(conn, showcase_id, body)
            .map(|node| AddNodeResult::Single(Box::new(node))),
        "grouping" => add_grouping(conn, showcase_id, body)
            .map(|node| AddNodeResult::Single(Box::new(node))),
        "notes" => add_notes_batch(conn, showcase_id, body).map(AddNodeResult::Batch),
        "catalog_entry" => add_catalog_entry(conn, showcase_id, body)
            .map(|node| AddNodeResult::Single(Box::new(node))),
        _ => {
            let label = body
                .get("type")
                .or_else(|| body.get("node_type"))
                .map(node_string)
                .unwrap_or_default();
            Err(DbError::Failed(format!("Unsupported node type: {label}.")))
        }
    }
}

/// Read the `note_id` a replace request names and confirm the note exists.
fn required_note_id(conn: &Connection, body: &Value) -> Result<i64, DbError> {
    let Some(note_id) = body.get("note_id").and_then(js_number) else {
        return Err(DbError::Failed("A valid note id is required.".to_owned()));
    };
    if !note_exists(conn, note_id)? {
        return Err(DbError::Failed("Note not found.".to_owned()));
    }
    Ok(note_id)
}

/// A non-null `cover_note_id` may name only an existing note, and only a
/// grouping carries a manual cover. Checked once, before the kind's branch.
/// `None` leaves the cover alone, `Some(None)` clears it, `Some(Some(id))`
/// sets it.
fn validate_cover_note(
    conn: &Connection,
    existing: &NodeRow,
    body: &Value,
) -> Result<Option<Option<i64>>, DbError> {
    let Some(raw) = body.get("cover_note_id") else {
        return Ok(None);
    };
    if raw.is_null() {
        return Ok(Some(None));
    }
    if existing.node_type != "grouping" {
        return Err(DbError::Failed(
            "A cover note can only be set on a grouping.".to_owned(),
        ));
    }
    let Some(cover_id) = js_number(raw) else {
        return Err(DbError::Failed("Cover note not found.".to_owned()));
    };
    if !note_exists(conn, cover_id)? {
        return Err(DbError::Failed("Cover note not found.".to_owned()));
    }
    Ok(Some(Some(cover_id)))
}

/// A grouping edits its name and its manual cover; `cover_note_id: null`
/// clears the cover.
fn update_grouping_node(
    conn: &Connection,
    existing: &NodeRow,
    body: &Value,
    cover: Option<Option<i64>>,
) -> Result<(), DbError> {
    if let Some(raw_name) = body.get("name") {
        let name = normalize_name(&route_name(Some(raw_name)));
        if name.is_empty() {
            return Err(DbError::Failed("Node name is required.".to_owned()));
        }
        conn.execute(
            "UPDATE showcase_nodes SET name = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![name, existing.id],
        )
        .map_err(classify)?;
    }
    if let Some(cover) = cover {
        conn.execute(
            "UPDATE showcase_nodes SET cover_note_id = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![cover, existing.id],
        )
        .map_err(classify)?;
    }
    Ok(())
}

/// A catalog shell either gains the note it stands for, becoming a note card
/// in place, or replaces its whole metadata block. The node keeps its parent,
/// position, and id either way.
fn update_catalog_entry_node(
    conn: &Connection,
    existing: &NodeRow,
    body: &Value,
) -> Result<(), DbError> {
    if body.get("note_id").is_some() {
        let note_id = required_note_id(conn, body)?;
        conn.execute(
            "UPDATE showcase_nodes
             SET node_type = 'note', note_id = ?1, catalog_number = NULL,
                 denomination = NULL, issue_date = NULL, source = NULL,
                 notes = NULL, updated_at = datetime('now')
             WHERE id = ?2",
            params![note_id, existing.id],
        )
        .map_err(classify)?;
    } else if body.get("entry").is_some() {
        // Metadata is replaced as a whole; the Placeholder stays unwritten.
        let entry = parse_catalog_entry(body)?;
        conn.execute(
            "UPDATE showcase_nodes
             SET catalog_number = ?1, denomination = ?2, issue_date = ?3,
                 source = ?4, notes = ?5, updated_at = datetime('now')
             WHERE id = ?6",
            params![
                entry.catalog_number,
                entry.denomination,
                entry.issue_date,
                entry.source,
                entry.notes,
                existing.id,
            ],
        )
        .map_err(classify)?;
    }
    Ok(())
}

/// A note card swaps the note it presents in place: the node keeps its
/// parent, position, and id. One transaction also repoints a grouping that
/// had manually chosen this card as its cover, so its card never shows a note
/// it no longer holds.
fn update_note_node(
    conn: &mut Connection,
    existing: &NodeRow,
    body: &Value,
) -> Result<(), DbError> {
    if body.get("note_id").is_none() {
        return Err(DbError::Failed(
            "A note id is required to replace the note.".to_owned(),
        ));
    }
    let note_id = required_note_id(conn, body)?;
    let tx = conn.transaction().map_err(classify)?;
    tx.execute(
        "UPDATE showcase_nodes
         SET note_id = ?1, updated_at = datetime('now')
         WHERE id = ?2",
        params![note_id, existing.id],
    )
    .map_err(classify)?;
    if let (Some(old_note_id), Some(parent_id)) = (existing.note_id, existing.parent_node_id) {
        tx.execute(
            "UPDATE showcase_nodes
             SET cover_note_id = ?1, updated_at = datetime('now')
             WHERE id = ?2 AND node_type = 'grouping' AND cover_note_id = ?3",
            params![note_id, parent_id, old_note_id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    Ok(())
}

/// Update one node in place, by its own kind. The cover rule is checked once,
/// before the branch, and the row is re-read through `get_node` afterwards so
/// the caller sees the update (including a shell that became a note).
pub(crate) fn update_showcase_node(
    conn: &mut Connection,
    id: i64,
    body: &Value,
) -> Result<ShowcaseNode, DbError> {
    let existing = get_node_row(conn, id)?
        .ok_or_else(|| DbError::Failed("Node not found.".to_owned()))?;
    let cover = validate_cover_note(conn, &existing, body)?;
    match existing.node_type.as_str() {
        "category" => {
            set_category_placement_label(conn, &existing, &route_name(body.get("name")))?;
        }
        "grouping" => update_grouping_node(conn, &existing, body, cover)?,
        "catalog_entry" => update_catalog_entry_node(conn, &existing, body)?,
        "note" => update_note_node(conn, &existing, body)?,
        // Legacy catch-all for a stored node_type no request can create.
        _ => return Err(DbError::Failed("A note node cannot be renamed.".to_owned())),
    }
    get_node(conn, id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))
}

pub(crate) fn delete_showcase_node(conn: &mut Connection, id: i64) -> Result<bool, DbError> {
    let changed = conn
        .execute("DELETE FROM showcase_nodes WHERE id = ?1", params![id])
        .map_err(classify)?;
    Ok(changed > 0)
}

fn child_ids(
    conn: &Connection,
    showcase_id: i64,
    parent_node_id: Option<i64>,
) -> Result<Vec<i64>, DbError> {
    let mut stmt = conn
        .prepare(
            "SELECT id FROM showcase_nodes
             WHERE showcase_id = ?1 AND parent_node_id IS ?2
             ORDER BY position ASC, id ASC",
        )
        .map_err(classify)?;
    let rows: Vec<i64> = stmt
        .query_map(params![showcase_id, parent_node_id], |row| row.get(0))
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    Ok(rows)
}

pub(crate) fn reorder_showcase_nodes(
    conn: &mut Connection,
    showcase_id: i64,
    parent_node_id: Option<i64>,
    ordered: &[i64],
) -> Result<Vec<ShowcaseNode>, DbError> {
    const MESSAGE: &str = "Reorder request must include every child exactly once.";
    ensure_showcase(conn, showcase_id)?;
    if let Some(parent_id) = parent_node_id {
        if parent_id <= 0 {
            return Err(DbError::Failed(
                "A valid parent node is required.".to_owned(),
            ));
        }
        let parent = get_node_row(conn, parent_id)?;
        let Some(parent) = parent else {
            return Err(DbError::Failed("Parent node not found.".to_owned()));
        };
        if parent.showcase_id != showcase_id {
            return Err(DbError::Failed("Parent node not found.".to_owned()));
        }
    }
    let current = child_ids(conn, showcase_id, parent_node_id)?;
    // `Number(x)` is NaN (non-positive here): it can never join the
    // permutation, so the reorder fails exactly like Node.
    if ordered.iter().any(|id| *id <= 0)
        || HashSet::<i64>::from_iter(ordered.iter().copied()).len() != ordered.len()
        || ordered.len() != current.len()
        || current.iter().any(|id| !ordered.contains(id))
    {
        return Err(DbError::Failed(MESSAGE.to_owned()));
    }
    let tx = conn.transaction().map_err(classify)?;
    write_sibling_positions(&tx, ordered)?;
    tx.commit().map_err(classify)?;
    let mut nodes = Vec::with_capacity(ordered.len());
    for id in ordered {
        nodes.push(load_node(conn, *id)?);
    }
    Ok(nodes)
}

/// Whether `node_id` sits anywhere inside the subtree rooted at `ancestor_id`
/// (including the root itself). Used to keep a grouping from moving into its
/// own subtree.
fn is_within_subtree(
    conn: &Connection,
    node_id: i64,
    ancestor_id: i64,
) -> Result<bool, DbError> {
    let mut cursor = Some(node_id);
    let mut steps = 0;
    while let Some(current) = cursor {
        if current == ancestor_id {
            return Ok(true);
        }
        cursor = get_node_row(conn, current)?.and_then(|row| row.parent_node_id);
        steps += 1;
        if steps > 256 {
            return Err(DbError::Failed(
                "The showcase tree contains a cycle.".to_owned(),
            ));
        }
    }
    Ok(false)
}

fn load_node(conn: &Connection, id: i64) -> Result<ShowcaseNode, DbError> {
    get_node(conn, id)?.ok_or_else(|| DbError::Failed("Node not found.".to_owned()))
}

fn write_sibling_positions(
    conn: &Connection,
    ordered: &[i64],
) -> Result<(), DbError> {
    for (index, id) in ordered.iter().enumerate() {
        conn.execute(
            "UPDATE showcase_nodes SET position = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![(index + 1) as i64, id],
        )
        .map_err(classify)?;
    }
    Ok(())
}

/// Both sibling lists a move rewrites: `source` is the old list without the
/// moved node, `target` the destination list with it inserted at `position`;
/// `source_index` is its old index and `same_parent` means they are one list.
struct SiblingOrder {
    source: Vec<i64>,
    target: Vec<i64>,
    source_index: usize,
    same_parent: bool,
}

/// Parse a move body: `parent_node_id` (null or absent means the top level)
/// and the required zero-based `position`.
fn parse_move_target(body: &Value) -> Result<(Option<i64>, usize), DbError> {
    let parent_node_id = match body.get("parent_node_id") {
        None | Some(Value::Null) => None,
        Some(value) => match js_number(value) {
            Some(parent_id) if parent_id > 0 => Some(parent_id),
            _ => {
                return Err(DbError::Failed(
                    "A valid parent node is required.".to_owned(),
                ));
            }
        },
    };

    let position = match body.get("position") {
        Some(Value::Number(number)) => number.as_i64(),
        _ => None,
    };
    let Some(position) = position else {
        return Err(DbError::Failed(
            "A position is required.".to_owned(),
        ));
    };
    if position < 0 {
        return Err(DbError::Failed(
            "Position must be zero or greater.".to_owned(),
        ));
    }
    Ok((parent_node_id, position as usize))
}

/// Placement rules shared with creation: a category stays at the top level,
/// and a grouping, placeholder, or note needs a category or grouping.
fn validate_move_placement(
    node: &NodeRow,
    parent_node_id: Option<i64>,
) -> Result<(), DbError> {
    if node.node_type == "category" {
        if parent_node_id.is_some() {
            return Err(DbError::Failed(
                "A category is placed at the top level.".to_owned(),
            ));
        }
    } else if parent_node_id.is_none() {
        let message = match node.node_type.as_str() {
            "grouping" => "A grouping needs a category or grouping.",
            "catalog_entry" => "A placeholder needs a category or grouping.",
            _ => "A note needs a category or grouping.",
        };
        return Err(DbError::Failed(message.to_owned()));
    }
    Ok(())
}

/// The destination parent must exist in the same Showcase, hold items, and not
/// sit inside the moved node's own subtree.
fn validate_move_parent(
    conn: &Connection,
    node: &NodeRow,
    parent_id: i64,
) -> Result<(), DbError> {
    let Some(parent) = get_node_row(conn, parent_id)? else {
        return Err(DbError::Failed("Parent node not found.".to_owned()));
    };
    if parent.showcase_id != node.showcase_id {
        return Err(DbError::Failed("Parent node not found.".to_owned()));
    }
    if parent.node_type != "category" && parent.node_type != "grouping" {
        return Err(DbError::Failed(
            "Only a category or grouping can hold items.".to_owned(),
        ));
    }
    if is_within_subtree(conn, parent_id, node.id)? {
        return Err(DbError::Failed(
            "A node cannot move inside itself.".to_owned(),
        ));
    }
    Ok(())
}

/// Read both sibling lists a move touches. `position` is the final zero-based
/// index in the target list after the source is removed, so it must fit the
/// target list once the node is gone.
fn compute_sibling_order(
    conn: &Connection,
    node: &NodeRow,
    parent_node_id: Option<i64>,
    position: usize,
) -> Result<SiblingOrder, DbError> {
    let old_children = child_ids(conn, node.showcase_id, node.parent_node_id)?;
    let Some(source_index) = old_children.iter().position(|child| *child == node.id) else {
        return Err(DbError::Failed("Node not found.".to_owned()));
    };
    let same_parent = parent_node_id == node.parent_node_id;
    let mut source = old_children;
    source.remove(source_index);
    let mut target = if same_parent {
        source.clone()
    } else {
        child_ids(conn, node.showcase_id, parent_node_id)?
    };
    if position > target.len() {
        return Err(DbError::Failed(
            "Position is out of range.".to_owned(),
        ));
    }
    target.insert(position, node.id);
    Ok(SiblingOrder {
        source,
        target,
        source_index,
        same_parent,
    })
}

/// Move one node to another parent and position. `position` is the final
/// zero-based index in the target sibling list after the source is removed;
/// both sibling lists are renumbered in one transaction.
pub(crate) fn move_showcase_node(
    conn: &mut Connection,
    id: i64,
    body: &Value,
) -> Result<ShowcaseNode, DbError> {
    let Some(node) = get_node_row(conn, id)? else {
        return Err(DbError::Failed("Node not found.".to_owned()));
    };
    let (parent_node_id, position) = parse_move_target(body)?;
    validate_move_placement(&node, parent_node_id)?;
    if let Some(parent_id) = parent_node_id {
        validate_move_parent(conn, &node, parent_id)?;
    }
    let order = compute_sibling_order(conn, &node, parent_node_id, position)?;

    // Dropping an item back where it already sits writes nothing.
    if order.same_parent && position == order.source_index {
        return load_node(conn, id);
    }

    let tx = conn.transaction().map_err(classify)?;
    if !order.same_parent {
        tx.execute(
            "UPDATE showcase_nodes SET parent_node_id = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![parent_node_id, id],
        )
        .map_err(classify)?;
        write_sibling_positions(&tx, &order.source)?;
    }
    write_sibling_positions(&tx, &order.target)?;
    tx.commit().map_err(classify)?;

    load_node(conn, id)
}
