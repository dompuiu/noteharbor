//! Snapshot helpers: sanitize, renumber, and filter a detached copy of the
//! live database for export.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;

use crate::images::normalize_images;

use super::{db_failed, io_failed, ArchiveError, IMAGE_API_PREFIX};

pub(super) fn parse_image_records(raw: Option<String>) -> Vec<Value> {
    let Some(raw) = raw else { return Vec::new() };
    if raw.is_empty() {
        return Vec::new();
    }
    match serde_json::from_str::<Value>(&raw) {
        Ok(Value::Array(items)) => items,
        _ => Vec::new(),
    }
}

pub(super) fn to_posix(value: &str) -> String {
    value
        .split(std::path::MAIN_SEPARATOR)
        .collect::<Vec<_>>()
        .join("/")
}

pub(super) fn to_fs_path(root: &Path, relative_posix: &str) -> PathBuf {
    let mut path = root.to_path_buf();
    for segment in relative_posix.split('/') {
        if !segment.is_empty() {
            path.push(segment);
        }
    }
    path
}

pub(super) fn table_exists(conn: &Connection, table: &str) -> Result<bool, ArchiveError> {
    let present: Option<String> = conn
        .query_row(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?1 LIMIT 1",
            params![table],
            |row| row.get(0),
        )
        .optional()
        .map_err(db_failed)?;
    Ok(present.is_some())
}

pub(super) fn showcase_table_names_present(conn: &Connection) -> Result<bool, ArchiveError> {
    for table in ["categories", "showcases", "showcase_nodes"] {
        if !table_exists(conn, table)? {
            return Ok(false);
        }
    }
    Ok(true)
}

pub(super) fn column_names(
    conn: &Connection,
    table: &str,
) -> Result<HashSet<String>, ArchiveError> {
    let mut stmt = conn
        .prepare("SELECT name FROM pragma_table_info(?1)")
        .map_err(db_failed)?;
    let rows = stmt
        .query_map(params![table], |row| row.get::<_, String>(0))
        .map_err(db_failed)?;
    let mut names = HashSet::new();
    for name in rows {
        names.insert(name.map_err(db_failed)?);
    }
    Ok(names)
}

fn sanitize_snapshot_images(conn: &Connection) -> Result<(), ArchiveError> {
    let rows: Vec<(i64, Option<String>)> = {
        let mut stmt = conn
            .prepare("SELECT id, images FROM banknotes")
            .map_err(db_failed)?;
        let mapped = stmt
            .query_map([], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, Option<String>>(1)?))
            })
            .map_err(db_failed)?;
        mapped.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };
    for (id, raw) in rows {
        let cleaned: Vec<Value> = parse_image_records(raw)
            .into_iter()
            .filter(|image| {
                let Some(obj) = image.as_object() else {
                    return false;
                };
                let local = obj
                    .get("localPath")
                    .and_then(Value::as_str)
                    .unwrap_or_default();
                if local.starts_with(IMAGE_API_PREFIX) {
                    return local
                        .strip_prefix(IMAGE_API_PREFIX)
                        .is_some_and(|relative| !to_posix(relative).is_empty());
                }
                true
            })
            .collect();
        let normalized = normalize_images(&Value::Array(cleaned));
        conn.execute(
            "UPDATE banknotes SET images = ?1 WHERE id = ?2",
            params![
                serde_json::to_string(&normalized).unwrap_or_else(|_| "[]".to_owned()),
                id
            ],
        )
        .map_err(db_failed)?;
    }
    Ok(())
}

fn strip_scrape_columns(conn: &Connection) -> Result<(), ArchiveError> {
    let columns = column_names(conn, "banknotes")?;
    for column in ["scrape_error", "scrape_status"] {
        if columns.contains(column) {
            conn.execute_batch(&format!("ALTER TABLE banknotes DROP COLUMN {column}"))
                .map_err(db_failed)?;
        }
    }
    Ok(())
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CopyEntry {
    pub from_relative: String,
    pub to_relative: String,
}

fn remap_note_image_path(local_path: &str, old_note_id: i64, new_note_id: i64) -> String {
    let prefix = format!("{IMAGE_API_PREFIX}notes/{old_note_id}/");
    if let Some(suffix) = local_path.strip_prefix(&prefix) {
        format!("{IMAGE_API_PREFIX}notes/{new_note_id}/{suffix}")
    } else {
        local_path.to_owned()
    }
}

pub(super) fn remap_reference(map: &HashMap<i64, i64>, value: Option<i64>) -> Option<i64> {
    value.and_then(|id| map.get(&id).copied())
}

fn update_sequence(conn: &Connection, table: &str, size: usize) -> Result<(), ArchiveError> {
    if size == 0 {
        conn.execute(
            "DELETE FROM sqlite_sequence WHERE name = ?1",
            params![table],
        )
        .map_err(db_failed)?;
        return Ok(());
    }
    let changed = conn
        .execute(
            "UPDATE sqlite_sequence SET seq = ?1 WHERE name = ?2",
            params![size as i64, table],
        )
        .map_err(db_failed)?;
    if changed == 0 {
        conn.execute(
            "INSERT INTO sqlite_sequence (name, seq) VALUES (?1, ?2)",
            params![table, size as i64],
        )
        .map_err(db_failed)?;
    }
    Ok(())
}

#[derive(Debug, Clone)]
pub(super) struct NodeRow {
    pub(super) id: i64,
    pub(super) showcase_id: Option<i64>,
    pub(super) parent_node_id: Option<i64>,
    pub(super) category_id: Option<i64>,
    pub(super) note_id: Option<i64>,
    pub(super) cover_note_id: Option<i64>,
}

fn renumber_showcase_tables(
    conn: &Connection,
    category_map: &HashMap<i64, i64>,
    showcase_map: &HashMap<i64, i64>,
    node_map: &HashMap<i64, i64>,
    note_map: &HashMap<i64, i64>,
    node_rows: &[NodeRow],
) -> Result<(), ArchiveError> {
    conn.execute_batch("UPDATE categories SET id = -id")
        .map_err(db_failed)?;
    conn.execute_batch("UPDATE showcases SET id = -id")
        .map_err(db_failed)?;
    conn.execute_batch("UPDATE showcase_nodes SET id = -id")
        .map_err(db_failed)?;

    for (old_id, new_id) in category_map {
        conn.execute(
            "UPDATE categories SET id = ?1 WHERE id = ?2",
            params![new_id, -old_id],
        )
        .map_err(db_failed)?;
    }
    for (old_id, new_id) in showcase_map {
        conn.execute(
            "UPDATE showcases SET id = ?1 WHERE id = ?2",
            params![new_id, -old_id],
        )
        .map_err(db_failed)?;
    }
    for row in node_rows {
        conn.execute(
            "UPDATE showcase_nodes
             SET id = ?1, showcase_id = ?2, category_id = ?3, note_id = ?4,
                 cover_note_id = ?5, parent_node_id = NULL
             WHERE id = ?6",
            params![
                node_map.get(&row.id),
                remap_reference(showcase_map, row.showcase_id),
                remap_reference(category_map, row.category_id),
                remap_reference(note_map, row.note_id),
                remap_reference(note_map, row.cover_note_id),
                -row.id,
            ],
        )
        .map_err(db_failed)?;
    }
    for row in node_rows {
        conn.execute(
            "UPDATE showcase_nodes SET parent_node_id = ?1 WHERE id = ?2",
            params![
                remap_reference(node_map, row.parent_node_id),
                node_map.get(&row.id),
            ],
        )
        .map_err(db_failed)?;
    }
    Ok(())
}

#[derive(Debug, Default)]
pub struct RenumberPlan {
    pub copy_plan: Vec<CopyEntry>,
}

fn query_ids(conn: &Connection, sql: &str) -> Result<Vec<i64>, ArchiveError> {
    let mut stmt = conn.prepare(sql).map_err(db_failed)?;
    let rows = stmt
        .query_map([], |row| row.get::<_, i64>(0))
        .map_err(db_failed)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)
}

/// Renumbers every PK from 1, rewrites note image paths, and returns the
/// image copy plan (notes ordered by collection then display order;
/// showcase parents resolved in a second pass over negated ids).
pub fn renumber_snapshot(conn: &Connection) -> Result<RenumberPlan, ArchiveError> {
    let collection_ids = query_ids(conn, "SELECT id FROM collections ORDER BY id ASC")?;
    let mut collection_map = HashMap::new();
    for (index, id) in collection_ids.iter().enumerate() {
        collection_map.insert(*id, index as i64 + 1);
    }

    let note_rows: Vec<(i64, Option<i64>, Option<String>)> = {
        let mut stmt = conn
            .prepare(
                "SELECT id, collection_id, images FROM banknotes
                 ORDER BY collection_id ASC, display_order ASC, id ASC",
            )
            .map_err(db_failed)?;
        let rows = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, Option<i64>>(1)?,
                    row.get::<_, Option<String>>(2)?,
                ))
            })
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };
    let mut note_map = HashMap::new();
    for (index, (id, _, _)) in note_rows.iter().enumerate() {
        note_map.insert(*id, index as i64 + 1);
    }

    let tag_rows: Vec<(i64, Option<i64>)> = {
        let mut stmt = conn
            .prepare("SELECT id, collection_id FROM tags ORDER BY collection_id ASC, id ASC")
            .map_err(db_failed)?;
        let rows = stmt
            .query_map([], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, Option<i64>>(1)?))
            })
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };
    let mut tag_map = HashMap::new();
    for (index, (id, _)) in tag_rows.iter().enumerate() {
        tag_map.insert(*id, index as i64 + 1);
    }

    let link_rows: Vec<(Option<i64>, Option<i64>)> = {
        let mut stmt = conn
            .prepare("SELECT banknote_id, tag_id FROM banknote_tags")
            .map_err(db_failed)?;
        let rows = stmt
            .query_map([], |row| {
                Ok((row.get::<_, Option<i64>>(0)?, row.get::<_, Option<i64>>(1)?))
            })
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };

    let has_showcases = showcase_table_names_present(conn)?;
    let category_ids = if has_showcases {
        query_ids(conn, "SELECT id FROM categories ORDER BY id ASC")?
    } else {
        Vec::new()
    };
    let showcase_ids = if has_showcases {
        query_ids(conn, "SELECT id FROM showcases ORDER BY id ASC")?
    } else {
        Vec::new()
    };
    let node_rows: Vec<NodeRow> = if has_showcases {
        let mut stmt = conn
            .prepare(
                "SELECT id, showcase_id, parent_node_id, category_id, note_id, cover_note_id
                 FROM showcase_nodes ORDER BY id ASC",
            )
            .map_err(db_failed)?;
        let rows = stmt
            .query_map([], |row| {
                Ok(NodeRow {
                    id: row.get(0)?,
                    showcase_id: row.get(1)?,
                    parent_node_id: row.get(2)?,
                    category_id: row.get(3)?,
                    note_id: row.get(4)?,
                    cover_note_id: row.get(5)?,
                })
            })
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    } else {
        Vec::new()
    };
    let mut category_map = HashMap::new();
    for (index, id) in category_ids.iter().enumerate() {
        category_map.insert(*id, index as i64 + 1);
    }
    let mut showcase_map = HashMap::new();
    for (index, id) in showcase_ids.iter().enumerate() {
        showcase_map.insert(*id, index as i64 + 1);
    }
    let mut node_map = HashMap::new();
    for (index, row) in node_rows.iter().enumerate() {
        node_map.insert(row.id, index as i64 + 1);
    }

    conn.execute_batch("PRAGMA foreign_keys = OFF")
        .map_err(db_failed)?;
    let outcome = renumber_snapshot_inner(
        conn,
        &collection_map,
        &note_map,
        &tag_map,
        &category_map,
        &showcase_map,
        &node_map,
        &note_rows,
        &tag_rows,
        &link_rows,
        &node_rows,
        has_showcases,
    );
    conn.execute_batch("PRAGMA foreign_keys = ON")
        .map_err(db_failed)?;
    outcome
}

#[allow(clippy::too_many_arguments)]
fn renumber_snapshot_inner(
    conn: &Connection,
    collection_map: &HashMap<i64, i64>,
    note_map: &HashMap<i64, i64>,
    tag_map: &HashMap<i64, i64>,
    category_map: &HashMap<i64, i64>,
    showcase_map: &HashMap<i64, i64>,
    node_map: &HashMap<i64, i64>,
    note_rows: &[(i64, Option<i64>, Option<String>)],
    tag_rows: &[(i64, Option<i64>)],
    link_rows: &[(Option<i64>, Option<i64>)],
    node_rows: &[NodeRow],
    has_showcases: bool,
) -> Result<RenumberPlan, ArchiveError> {
    conn.execute_batch("UPDATE collections SET id = -id")
        .map_err(db_failed)?;
    conn.execute_batch("UPDATE banknotes SET id = -id")
        .map_err(db_failed)?;
    conn.execute_batch("UPDATE tags SET id = -id")
        .map_err(db_failed)?;

    for (old_id, new_id) in collection_map {
        conn.execute(
            "UPDATE collections SET id = ?1 WHERE id = ?2",
            params![new_id, -old_id],
        )
        .map_err(db_failed)?;
    }

    let mut copy_plan = Vec::new();
    let mut seen_targets = HashSet::new();
    let mut next_order: HashMap<i64, i64> = HashMap::new();
    for (old_id, collection_id, raw_images) in note_rows {
        let new_id = note_map.get(old_id).copied().unwrap_or(0);
        let new_collection_id = collection_id
            .and_then(|id| collection_map.get(&id).copied())
            .ok_or_else(|| {
                ArchiveError::internal("Export snapshot has invalid collection references.")
            })?;
        let mut rewritten = Vec::new();
        for image in parse_image_records(raw_images.clone()) {
            let Some(obj) = image.as_object().cloned() else {
                rewritten.push(image);
                continue;
            };
            let local = obj
                .get("localPath")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_owned();
            if !local.starts_with(IMAGE_API_PREFIX) {
                rewritten.push(image);
                continue;
            }
            let new_local = remap_note_image_path(&local, *old_id, new_id);
            let old_relative = to_posix(&local[IMAGE_API_PREFIX.len()..]);
            let new_relative = to_posix(&new_local[IMAGE_API_PREFIX.len()..]);
            if !old_relative.is_empty()
                && !new_relative.is_empty()
                && seen_targets.insert(new_relative.clone())
            {
                copy_plan.push(CopyEntry {
                    from_relative: old_relative,
                    to_relative: new_relative,
                });
            }
            let mut updated = obj;
            updated.insert("localPath".to_owned(), Value::String(new_local));
            rewritten.push(Value::Object(updated));
        }
        let order = next_order.entry(new_collection_id).or_insert(0);
        *order += 1;
        conn.execute(
            "UPDATE banknotes SET id = ?1, collection_id = ?2, display_order = ?3, images = ?4 WHERE id = ?5",
            params![
                new_id,
                new_collection_id,
                *order,
                Value::Array(rewritten).to_string(),
                -old_id,
            ],
        )
        .map_err(db_failed)?;
    }

    for (old_id, collection_id) in tag_rows {
        let new_collection_id = collection_id
            .and_then(|id| collection_map.get(&id).copied())
            .ok_or_else(|| {
                ArchiveError::internal("Export snapshot has invalid collection references.")
            })?;
        conn.execute(
            "UPDATE tags SET id = ?1, collection_id = ?2 WHERE id = ?3",
            params![tag_map.get(old_id), new_collection_id, -old_id],
        )
        .map_err(db_failed)?;
    }

    conn.execute("DELETE FROM banknote_tags", [])
        .map_err(db_failed)?;
    for (note_id, tag_id) in link_rows {
        let (Some(new_note), Some(new_tag)) = (
            note_id.and_then(|id| note_map.get(&id).copied()),
            tag_id.and_then(|id| tag_map.get(&id).copied()),
        ) else {
            continue;
        };
        conn.execute(
            "INSERT OR IGNORE INTO banknote_tags (banknote_id, tag_id) VALUES (?1, ?2)",
            params![new_note, new_tag],
        )
        .map_err(db_failed)?;
    }

    if has_showcases {
        renumber_showcase_tables(
            conn,
            category_map,
            showcase_map,
            node_map,
            note_map,
            node_rows,
        )?;
    }

    let mut sequences: Vec<(&str, usize)> = vec![
        ("collections", collection_map.len()),
        ("banknotes", note_map.len()),
        ("tags", tag_map.len()),
    ];
    if has_showcases {
        sequences.extend([
            ("categories", category_map.len()),
            ("showcases", showcase_map.len()),
            ("showcase_nodes", node_map.len()),
        ]);
    }
    for (table, size) in sequences {
        update_sequence(conn, table, size)?;
    }

    Ok(RenumberPlan { copy_plan })
}

fn delete_orphaned_snapshot_rows(conn: &Connection) -> Result<(), ArchiveError> {
    conn.execute_batch(
        "DELETE FROM banknote_tags
         WHERE banknote_id IN (
           SELECT id FROM banknotes
           WHERE collection_id IS NULL OR collection_id NOT IN (SELECT id FROM collections)
         ) OR tag_id IN (
           SELECT id FROM tags
           WHERE collection_id IS NULL OR collection_id NOT IN (SELECT id FROM collections)
         );
         DELETE FROM banknotes
         WHERE collection_id IS NULL OR collection_id NOT IN (SELECT id FROM collections);
         DELETE FROM tags
         WHERE collection_id IS NULL OR collection_id NOT IN (SELECT id FROM collections);
         DELETE FROM banknote_tags
         WHERE banknote_id NOT IN (SELECT id FROM banknotes)
            OR tag_id NOT IN (SELECT id FROM tags);",
    )
    .map_err(db_failed)?;
    if showcase_table_names_present(conn)? {
        conn.execute_batch(
            "DELETE FROM showcase_nodes
             WHERE note_id IS NOT NULL AND note_id NOT IN (SELECT id FROM banknotes);
             UPDATE showcase_nodes
             SET cover_note_id = NULL
             WHERE cover_note_id IS NOT NULL
               AND cover_note_id NOT IN (SELECT id FROM banknotes);",
        )
        .map_err(db_failed)?;
    }
    Ok(())
}

// --- filtered-export showcase helpers --------------------------------------

fn list_showcases_with_unkept_notes(
    conn: &Connection,
    kept: &[i64],
) -> Result<Vec<(i64, String)>, ArchiveError> {
    if kept.is_empty() {
        return Ok(Vec::new());
    }
    let placeholders = kept.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let sql = format!(
        "SELECT DISTINCT showcases.id AS id, showcases.name AS name
         FROM showcases
         INNER JOIN showcase_nodes ON showcase_nodes.showcase_id = showcases.id
         WHERE (
           showcase_nodes.note_id IS NOT NULL AND showcase_nodes.note_id NOT IN (
             SELECT id FROM banknotes WHERE collection_id IN ({placeholders})
           )
         ) OR (
           showcase_nodes.cover_note_id IS NOT NULL
           AND showcase_nodes.cover_note_id NOT IN (
             SELECT id FROM banknotes WHERE collection_id IN ({placeholders})
           )
         )
         ORDER BY showcases.id ASC"
    );
    let mut stmt = conn.prepare(&sql).map_err(db_failed)?;
    let mut query_params: Vec<&dyn rusqlite::ToSql> = Vec::with_capacity(kept.len() * 2);
    for id in kept {
        query_params.push(id);
    }
    for id in kept {
        query_params.push(id);
    }
    let rows = stmt
        .query_map(query_params.as_slice(), |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(db_failed)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)
}

fn omit_showcases(conn: &Connection, ids: &[i64]) -> Result<(), ArchiveError> {
    if ids.is_empty() {
        return Ok(());
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let params: Vec<&dyn rusqlite::ToSql> =
        ids.iter().map(|id| id as &dyn rusqlite::ToSql).collect();
    conn.execute(
        &format!("DELETE FROM showcase_nodes WHERE showcase_id IN ({placeholders})"),
        params.as_slice(),
    )
    .map_err(db_failed)?;
    conn.execute(
        &format!("DELETE FROM showcases WHERE id IN ({placeholders})"),
        params.as_slice(),
    )
    .map_err(db_failed)?;
    Ok(())
}

fn showcase_requirements(conn: &Connection) -> Result<HashMap<i64, Vec<i64>>, ArchiveError> {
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
        .map_err(db_failed)?;
    let rows = stmt
        .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?)))
        .map_err(db_failed)?;
    let mut by_showcase: HashMap<i64, Vec<i64>> = HashMap::new();
    for row in rows {
        let (showcase_id, collection_id) = row.map_err(db_failed)?;
        by_showcase.entry(showcase_id).or_default();
        let list = by_showcase.get_mut(&showcase_id).expect("entry exists");
        if !list.contains(&collection_id) {
            list.push(collection_id);
        }
    }
    Ok(by_showcase)
}

fn names_by_id(
    conn: &Connection,
    table: &str,
    ids: &[i64],
) -> Result<HashMap<i64, String>, ArchiveError> {
    let mut names = HashMap::new();
    if ids.is_empty() {
        return Ok(names);
    }
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let mut stmt = conn
        .prepare(&format!(
            "SELECT id, name FROM {table} WHERE id IN ({placeholders})"
        ))
        .map_err(db_failed)?;
    let params: Vec<&dyn rusqlite::ToSql> =
        ids.iter().map(|id| id as &dyn rusqlite::ToSql).collect();
    let rows = stmt
        .query_map(params.as_slice(), |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(db_failed)?;
    for row in rows {
        let (id, name) = row.map_err(db_failed)?;
        names.insert(id, name);
    }
    Ok(names)
}

fn assert_selected_showcases_have_collections(
    conn: &Connection,
    selected: &[i64],
    kept: &[i64],
) -> Result<(), ArchiveError> {
    if selected.is_empty() {
        return Ok(());
    }
    let requirements = showcase_requirements(conn)?;
    let kept_set: HashSet<i64> = kept.iter().copied().collect();
    let showcase_names = names_by_id(conn, "showcases", selected)?;
    let mut violations = Vec::new();
    for showcase_id in selected {
        let required = requirements.get(showcase_id).cloned().unwrap_or_default();
        let missing: Vec<i64> = required
            .into_iter()
            .filter(|id| !kept_set.contains(id))
            .collect();
        if !missing.is_empty() {
            let collection_names = names_by_id(conn, "collections", &missing)?;
            let missing_names: Vec<String> = missing
                .iter()
                .map(|id| {
                    collection_names
                        .get(id)
                        .cloned()
                        .unwrap_or_else(|| format!("#{id}"))
                })
                .collect();
            let name = showcase_names
                .get(showcase_id)
                .cloned()
                .unwrap_or_else(|| format!("#{showcase_id}"));
            violations.push(format!(
                "Showcase \"{name}\" needs {}",
                missing_names
                    .iter()
                    .map(|name| format!("\"{name}\""))
                    .collect::<Vec<_>>()
                    .join(", ")
            ));
        }
    }
    if !violations.is_empty() {
        return Err(ArchiveError::bad_request(format!(
            "{}. Select the missing collections or deselect the showcase.",
            violations.join("; ")
        )));
    }
    Ok(())
}

fn omit_unselected_showcases(conn: &Connection, selected: &[i64]) -> Result<(), ArchiveError> {
    if selected.is_empty() {
        conn.execute("DELETE FROM showcase_nodes", [])
            .map_err(db_failed)?;
        conn.execute("DELETE FROM showcases", [])
            .map_err(db_failed)?;
        return Ok(());
    }
    let placeholders = selected.iter().map(|_| "?").collect::<Vec<_>>().join(", ");
    let params: Vec<&dyn rusqlite::ToSql> = selected
        .iter()
        .map(|id| id as &dyn rusqlite::ToSql)
        .collect();
    conn.execute(
        &format!("DELETE FROM showcase_nodes WHERE showcase_id NOT IN ({placeholders})"),
        params.as_slice(),
    )
    .map_err(db_failed)?;
    conn.execute(
        &format!("DELETE FROM showcases WHERE id NOT IN ({placeholders})"),
        params.as_slice(),
    )
    .map_err(db_failed)?;
    Ok(())
}

fn delete_unplaced_categories(conn: &Connection) -> Result<(), ArchiveError> {
    conn.execute(
        "DELETE FROM categories
         WHERE id NOT IN (
           SELECT DISTINCT category_id FROM showcase_nodes WHERE category_id IS NOT NULL
         )",
        [],
    )
    .map_err(db_failed)?;
    Ok(())
}

#[derive(Debug)]
pub struct FilteredExport {
    pub export_images_dir: PathBuf,
    pub selected_count: usize,
    pub selected_showcase_count: Option<i64>,
    pub omitted_showcases: Vec<(i64, String)>,
}

#[allow(clippy::too_many_arguments)]
pub fn build_filtered_export_snapshot(
    snapshot_path: &Path,
    selected_collections: Option<Vec<i64>>,
    export_images_dir: &Path,
    source_images_dir: &Path,
    selected_showcases: Option<Vec<i64>>,
) -> Result<FilteredExport, ArchiveError> {
    let conn = Connection::open(snapshot_path).map_err(db_failed)?;
    conn.execute_batch("PRAGMA foreign_keys = ON")
        .map_err(db_failed)?;

    let all_ids = query_ids(&conn, "SELECT id FROM collections ORDER BY id ASC")?;
    let selected_set: Option<HashSet<i64>> = selected_collections
        .as_ref()
        .map(|ids| ids.iter().copied().collect());
    let kept: Vec<i64> = all_ids
        .iter()
        .filter(|id| {
            selected_set.as_ref().is_some_and(|set| set.contains(id)) || selected_set.is_none()
        })
        .copied()
        .collect();

    if selected_set.is_some() && kept.is_empty() {
        return Err(ArchiveError::bad_request(
            "Choose at least one valid collection to export.",
        ));
    }
    let unselected: Vec<i64> = all_ids
        .iter()
        .filter(|id| !kept.contains(id))
        .copied()
        .collect();

    delete_orphaned_snapshot_rows(&conn)?;

    let mut omitted = Vec::new();
    let has_showcases = showcase_table_names_present(&conn)?;
    if let Some(selected) = selected_showcases.as_ref() {
        if has_showcases {
            let existing: HashSet<i64> = query_ids(&conn, "SELECT id FROM showcases")?
                .into_iter()
                .collect();
            let kept_showcases: Vec<i64> = selected
                .iter()
                .filter(|id| existing.contains(id))
                .copied()
                .collect();
            assert_selected_showcases_have_collections(&conn, &kept_showcases, &kept)?;
            omit_unselected_showcases(&conn, &kept_showcases)?;
            delete_unplaced_categories(&conn)?;
        }
    } else if selected_set.is_some() && has_showcases {
        let stranded = list_showcases_with_unkept_notes(&conn, &kept)?;
        omit_showcases(
            &conn,
            &stranded.iter().map(|(id, _)| *id).collect::<Vec<_>>(),
        )?;
        delete_unplaced_categories(&conn)?;
        omitted = stranded;
    }

    if !unselected.is_empty() {
        let placeholders = unselected
            .iter()
            .map(|_| "?")
            .collect::<Vec<_>>()
            .join(", ");
        let params: Vec<&dyn rusqlite::ToSql> = unselected
            .iter()
            .map(|id| id as &dyn rusqlite::ToSql)
            .collect();
        conn.execute(
            &format!("DELETE FROM banknotes WHERE collection_id IN ({placeholders})"),
            params.as_slice(),
        )
        .map_err(db_failed)?;
        conn.execute(
            &format!("DELETE FROM tags WHERE collection_id IN ({placeholders})"),
            params.as_slice(),
        )
        .map_err(db_failed)?;
        conn.execute(
            "DELETE FROM banknote_tags
             WHERE banknote_id NOT IN (SELECT id FROM banknotes)
                OR tag_id NOT IN (SELECT id FROM tags)",
            [],
        )
        .map_err(db_failed)?;
        conn.execute(
            &format!("DELETE FROM collections WHERE id IN ({placeholders})"),
            params.as_slice(),
        )
        .map_err(db_failed)?;
    }

    sanitize_snapshot_images(&conn)?;
    let plan = renumber_snapshot(&conn)?;
    strip_scrape_columns(&conn)?;

    let violations: Vec<i64> = {
        let mut stmt = conn
            .prepare("PRAGMA foreign_key_check")
            .map_err(db_failed)?;
        let rows = stmt.query_map([], |_| Ok(0_i64)).map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };
    if !violations.is_empty() {
        return Err(ArchiveError::internal(
            "Export snapshot has invalid collection references.",
        ));
    }

    conn.execute_batch("VACUUM").map_err(db_failed)?;

    let selected_showcase_count = if selected_showcases.is_some() && has_showcases {
        Some(
            conn.query_row("SELECT COUNT(*) FROM showcases", [], |row| {
                row.get::<_, i64>(0)
            })
            .map_err(db_failed)?,
        )
    } else {
        None
    };

    copy_image_plan_for_export(source_images_dir, export_images_dir, &plan.copy_plan)?;
    drop(conn);

    Ok(FilteredExport {
        export_images_dir: export_images_dir.to_path_buf(),
        selected_count: kept.len(),
        selected_showcase_count,
        omitted_showcases: omitted,
    })
}

fn copy_image_plan_for_export(
    source_images_dir: &Path,
    target_images_dir: &Path,
    copy_plan: &[CopyEntry],
) -> Result<(), ArchiveError> {
    std::fs::create_dir_all(target_images_dir).map_err(io_failed)?;
    for entry in copy_plan {
        let source = to_fs_path(source_images_dir, &entry.from_relative);
        if !source.is_file() {
            continue;
        }
        let target = to_fs_path(target_images_dir, &entry.to_relative);
        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent).map_err(io_failed)?;
        }
        std::fs::copy(&source, &target).map_err(io_failed)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn memory_db() -> Connection {
        let conn = Connection::open_in_memory().expect("memory db");
        conn.execute_batch("PRAGMA foreign_keys = OFF")
            .expect("pragma");
        conn
    }

    #[test]
    fn strip_scrape_columns_drops_and_preserves() {
        let conn = memory_db();
        conn.execute_batch(
            "CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT, denomination TEXT,
               scrape_status TEXT DEFAULT 'pending', scrape_error TEXT
             );
             INSERT INTO banknotes (denomination, scrape_status, scrape_error)
             VALUES ('10 Lei', 'failed', 'boom');",
        )
        .expect("seed");
        strip_scrape_columns(&conn).expect("strip");
        let columns = column_names(&conn, "banknotes").expect("columns");
        assert!(!columns.contains("scrape_status"));
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM banknotes", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 1);
        strip_scrape_columns(&conn).expect("idempotent");
    }

    #[test]
    fn sanitize_and_renumber_preserve_thumbnails_and_remap() {
        let conn = memory_db();
        conn.execute_batch(
            "CREATE TABLE collections (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
             CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT, collection_id INTEGER,
               display_order INTEGER, denomination TEXT, images TEXT
             );
             CREATE TABLE tags (
               id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, collection_id INTEGER NOT NULL
             );
             CREATE TABLE banknote_tags (
               banknote_id INTEGER NOT NULL, tag_id INTEGER NOT NULL,
               PRIMARY KEY (banknote_id, tag_id)
             );
             INSERT INTO collections (id, name) VALUES (10, 'A'), (25, 'B');
             INSERT INTO tags (id, name, collection_id) VALUES (50, 't1', 10), (60, 't2', 25);",
        )
        .expect("seed");
        for (id, collection, order, name, images) in [
            (
                100,
                10,
                5,
                "10 Lei",
                serde_json::json!([
                    { "type": "front", "variant": "full", "localPath": "/api/images/notes/100/front-full.jpg", "origin": "scraped" },
                    { "type": "front", "variant": "thumbnail", "localPath": "/api/images/notes/100/front-thumbnail.jpg", "origin": "scraped" },
                ])
                .to_string(),
            ),
            (
                300,
                10,
                1,
                "20 Lei",
                serde_json::json!([
                    { "type": "back", "variant": "full", "localPath": "/api/images/notes/300/back-full.jpg", "origin": "uploaded" },
                ])
                .to_string(),
            ),
        ] {
            conn.execute(
                "INSERT INTO banknotes (id, collection_id, display_order, denomination, images)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![id, collection, order, name, images],
            )
            .expect("insert note");
        }
        conn.execute(
            "INSERT INTO banknote_tags (banknote_id, tag_id) VALUES (100, 50), (300, 50)",
            [],
        )
        .expect("links");

        sanitize_snapshot_images(&conn).expect("sanitize");
        let dirty: String = conn
            .query_row("SELECT images FROM banknotes WHERE id = 100", [], |row| {
                row.get(0)
            })
            .expect("dirty");
        assert!(dirty.contains("thumbnail"));

        let plan = renumber_snapshot(&conn).expect("renumber");
        let ids: Vec<i64> =
            query_ids(&conn, "SELECT id FROM collections ORDER BY id").expect("ids");
        assert_eq!(ids, vec![1, 2]);
        let images: Vec<String> = {
            let mut stmt = conn
                .prepare("SELECT images FROM banknotes ORDER BY id")
                .expect("stmt");
            let rows = stmt
                .query_map([], |row| row.get::<_, String>(0))
                .expect("rows");
            rows.collect::<Result<Vec<_>, _>>().expect("collect")
        };
        assert!(images[1].contains("/api/images/notes/2/front-thumbnail.jpg"));
        let targets: Vec<String> = {
            let mut list = plan
                .copy_plan
                .iter()
                .map(|entry| entry.to_relative.clone())
                .collect::<Vec<_>>();
            list.sort();
            list
        };
        assert_eq!(
            targets,
            vec![
                "notes/1/back-full.jpg",
                "notes/2/front-full.jpg",
                "notes/2/front-thumbnail.jpg",
            ]
        );
    }
}

#[cfg(test)]
mod coverage_tests {
    use super::*;
    use rusqlite::params;

    fn full_db() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("banknotes.db");
        let pool = crate::db::open_pool(&path).expect("pool");
        drop(pool);
        let conn = Connection::open(&path).expect("open");
        conn.execute_batch("PRAGMA foreign_keys = OFF")
            .expect("pragma");
        (dir, conn)
    }

    fn seed(conn: &Connection, collection: i64, note: i64, name: &str) {
        conn.execute(
            "INSERT OR IGNORE INTO collections (id, name, display_order) VALUES (?1, ?2, ?1)",
            params![collection, format!("C{collection}")],
        )
        .expect("collection");
        conn.execute(
            "INSERT INTO banknotes (id, collection_id, display_order, denomination)
             VALUES (?1, ?2, 1, ?3)",
            params![note, collection, name],
        )
        .expect("note");
    }

    #[test]
    fn small_snapshot_helpers_handle_empty_and_invalid_input() {
        assert!(parse_image_records(None).is_empty());
        assert!(parse_image_records(Some(String::new())).is_empty());
        assert!(parse_image_records(Some("junk".to_owned())).is_empty());
        assert!(parse_image_records(Some("{}".to_owned())).is_empty());
        assert_eq!(
            parse_image_records(Some("[1]".to_owned())),
            vec![serde_json::json!(1)]
        );

        assert_eq!(to_posix("/a//b/"), "/a//b/");
        let path = to_fs_path(Path::new("/root"), "//a//b");
        assert_eq!(path, Path::new("/root/a/b"));
        assert_eq!(remap_note_image_path("/other/x", 1, 2), "/other/x");
        assert_eq!(
            remap_note_image_path("/api/images/notes/1/x", 1, 2),
            "/api/images/notes/2/x"
        );
        assert_eq!(remap_reference(&HashMap::new(), None), None);
        assert_eq!(remap_reference(&HashMap::from([(1, 9)]), Some(1)), Some(9));
        assert!(
            !table_exists(&Connection::open_in_memory().expect("memory"), "x").expect("lookup")
        );
        assert!(
            !showcase_table_names_present(&Connection::open_in_memory().expect("memory"))
                .expect("lookup")
        );
        assert!(
            column_names(&Connection::open_in_memory().expect("memory"), "x")
                .expect("columns")
                .is_empty()
        );
    }

    #[test]
    fn sanitize_drops_unusable_image_records() {
        let (_dir, conn) = full_db();
        seed(&conn, 1, 1, "one");
        conn.execute(
            "UPDATE banknotes SET images = ?1 WHERE id = 1",
            params![serde_json::json!([
                "not an object",
                {"type": "front", "variant": "full", "localPath": "/api/images/"},
                {"type": "front", "variant": "thumbnail", "localPath": "/elsewhere/x.jpg"},
                {"type": "back", "variant": "full", "localPath": "/api/images/notes/1/back.jpg"}
            ])
            .to_string()],
        )
        .expect("images");

        sanitize_snapshot_images(&conn).expect("sanitize");
        let raw: String = conn
            .query_row("SELECT images FROM banknotes WHERE id = 1", [], |row| {
                row.get(0)
            })
            .expect("images");
        assert!(raw.contains("back.jpg"));
        assert!(raw.contains("elsewhere"));
        assert!(!raw.contains("not an object"));
    }

    #[test]
    fn update_sequence_deletes_updates_and_inserts() {
        let conn = Connection::open_in_memory().expect("db");
        conn.execute_batch(
            "CREATE TABLE t (id INTEGER PRIMARY KEY AUTOINCREMENT);
             INSERT INTO t (id) VALUES (5);",
        )
        .expect("seed");

        update_sequence(&conn, "t", 0).expect("delete");
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_sequence WHERE name = 't'",
                [],
                |row| row.get(0),
            )
            .expect("count");
        assert_eq!(count, 0);

        update_sequence(&conn, "t", 7).expect("insert");
        let seq: i64 = conn
            .query_row(
                "SELECT seq FROM sqlite_sequence WHERE name = 't'",
                [],
                |row| row.get(0),
            )
            .expect("seq");
        assert_eq!(seq, 7);

        update_sequence(&conn, "t", 9).expect("update");
        let seq: i64 = conn
            .query_row(
                "SELECT seq FROM sqlite_sequence WHERE name = 't'",
                [],
                |row| row.get(0),
            )
            .expect("seq");
        assert_eq!(seq, 9);
    }

    #[test]
    fn renumber_rejects_dangling_collection_references() {
        let (_dir, conn) = full_db();
        conn.execute(
            "INSERT INTO banknotes (id, collection_id, denomination) VALUES (1, 99, 'x')",
            [],
        )
        .expect("note");
        let error = renumber_snapshot(&conn).expect_err("dangling note");
        assert!(error.message.contains("invalid collection references"));

        let (_dir, conn) = full_db();
        conn.execute("INSERT INTO collections (id, name) VALUES (1, 'C')", [])
            .expect("collection");
        conn.execute(
            "INSERT INTO tags (id, name, collection_id) VALUES (1, 't', 99)",
            [],
        )
        .expect("tag");
        let error = renumber_snapshot(&conn).expect_err("dangling tag");
        assert!(error.message.contains("invalid collection references"));
    }

    #[test]
    fn renumber_skips_unusable_images_and_duplicate_targets() {
        let (_dir, conn) = full_db();
        seed(&conn, 1, 10, "one");
        seed(&conn, 1, 20, "two");
        let images = serde_json::json!([
            "plain",
            {"type": "front", "variant": "full", "localPath": "/elsewhere/x.jpg"},
            {"type": "front", "variant": "full", "localPath": "/api/images/notes/10/front.jpg"},
            {"type": "front", "variant": "full", "localPath": "/api/images/notes/10/front.jpg"}
        ])
        .to_string();
        conn.execute(
            "UPDATE banknotes SET images = ?1 WHERE id = 10",
            params![images],
        )
        .expect("images");
        conn.execute(
            "INSERT INTO banknote_tags (banknote_id, tag_id) VALUES (999, 999)",
            [],
        )
        .expect("dangling link");

        let plan = renumber_snapshot(&conn).expect("renumber");
        assert_eq!(plan.copy_plan.len(), 1, "the shared target is copied once");
        assert_eq!(plan.copy_plan[0].to_relative, "notes/1/front.jpg");
    }

    #[test]
    fn orphaned_snapshot_rows_are_removed_with_showcases() {
        let (_dir, conn) = full_db();
        seed(&conn, 1, 1, "one");
        conn.execute("INSERT INTO showcases (id, name) VALUES (1, 'S')", [])
            .expect("showcase");
        conn.execute(
            "INSERT INTO showcase_nodes (id, showcase_id, node_type, note_id, cover_note_id)
             VALUES (1, 1, 'note', 1, 1), (2, 1, 'note', 99, 99)",
            [],
        )
        .expect("nodes");

        delete_orphaned_snapshot_rows(&conn).expect("cleanup");
        let rows: Vec<(i64, Option<i64>)> = {
            let mut stmt = conn
                .prepare("SELECT id, cover_note_id FROM showcase_nodes ORDER BY id")
                .expect("stmt");
            stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
                .expect("rows")
                .collect::<Result<Vec<_>, _>>()
                .expect("collect")
        };
        assert_eq!(rows, vec![(1, Some(1))]);
    }

    #[test]
    fn selected_showcases_are_checked_against_collections() {
        let (_dir, conn) = full_db();
        seed(&conn, 1, 1, "one");
        conn.execute("INSERT INTO showcases (id, name) VALUES (1, 'S')", [])
            .expect("showcase");
        conn.execute(
            "INSERT INTO showcase_nodes (showcase_id, node_type, note_id) VALUES (1, 'note', 1)",
            [],
        )
        .expect("node");
        // A second note points at a collection row that is not present.
        conn.execute(
            "INSERT INTO banknotes (id, collection_id, denomination) VALUES (2, 99, 'x')",
            [],
        )
        .expect("dangling note");
        conn.execute(
            "INSERT INTO showcase_nodes (showcase_id, node_type, note_id) VALUES (1, 'note', 2)",
            [],
        )
        .expect("node");

        let error = assert_selected_showcases_have_collections(&conn, &[1], &[1])
            .expect_err("missing collection");
        assert!(
            error.message.contains("Showcase \"S\" needs \"#99\""),
            "{}",
            error.message
        );

        assert!(assert_selected_showcases_have_collections(&conn, &[], &[]).is_ok());
        assert!(assert_selected_showcases_have_collections(&conn, &[1], &[1, 99]).is_ok());
        assert!(names_by_id(&conn, "showcases", &[]).unwrap().is_empty());
        assert!(list_showcases_with_unkept_notes(&conn, &[])
            .unwrap()
            .is_empty());
        omit_showcases(&conn, &[]).expect("empty omit");
        omit_unselected_showcases(&conn, &[]).expect("delete all");
        let remaining: i64 = conn
            .query_row("SELECT COUNT(*) FROM showcases", [], |row| row.get(0))
            .expect("count");
        assert_eq!(remaining, 0);
    }

    #[test]
    fn filtered_export_copies_images_and_filters_both_dimensions() {
        let (dir, conn) = full_db();
        seed(&conn, 1, 1, "one");
        seed(&conn, 2, 2, "two");
        conn.execute(
            "INSERT INTO showcases (id, name) VALUES (1, 'S1'), (2, 'S2')",
            [],
        )
        .expect("showcases");
        conn.execute(
            "INSERT INTO showcase_nodes (showcase_id, node_type, note_id) VALUES (1, 'note', 1)",
            [],
        )
        .expect("node");
        conn.execute(
            "INSERT INTO showcase_nodes (showcase_id, node_type, note_id) VALUES (2, 'note', 2)",
            [],
        )
        .expect("node");
        let source_images = dir.path().join("images");
        std::fs::create_dir_all(source_images.join("notes").join("1")).expect("source dir");
        std::fs::write(
            source_images.join("notes").join("1").join("front.jpg"),
            b"x",
        )
        .expect("source");
        conn.execute(
            "UPDATE banknotes SET images = ?1 WHERE id = 1",
            params![serde_json::json!([
                {"type": "front", "variant": "full", "localPath": "/api/images/notes/1/front.jpg"},
                {"type": "back", "variant": "full", "localPath": "/api/images/notes/1/missing.jpg"}
            ])
            .to_string()],
        )
        .expect("images");
        drop(conn);

        let snapshot = dir.path().join("snapshot.db");
        std::fs::copy(dir.path().join("banknotes.db"), &snapshot).expect("copy db");
        let export_images = dir.path().join("export-images");
        let output = build_filtered_export_snapshot(
            &snapshot,
            Some(vec![1]),
            &export_images,
            &source_images,
            Some(vec![1, 99]),
        )
        .expect("filtered export");
        assert_eq!(output.selected_count, 1);
        assert_eq!(output.selected_showcase_count, Some(1));
        assert!(output.omitted_showcases.is_empty());
        assert!(export_images
            .join("notes")
            .join("1")
            .join("front.jpg")
            .is_file());
        assert!(!export_images
            .join("notes")
            .join("1")
            .join("missing.jpg")
            .exists());

        // A collection filter that strands a showcase omits the showcase.
        let snapshot = dir.path().join("snapshot2.db");
        std::fs::copy(dir.path().join("banknotes.db"), &snapshot).expect("copy db");
        let output = build_filtered_export_snapshot(
            &snapshot,
            Some(vec![2]),
            &dir.path().join("export2"),
            &source_images,
            None,
        )
        .expect("stranded export");
        assert_eq!(output.omitted_showcases, vec![(1, "S1".to_owned())]);

        let snapshot = dir.path().join("snapshot3.db");
        std::fs::copy(dir.path().join("banknotes.db"), &snapshot).expect("copy db");
        let error = build_filtered_export_snapshot(
            &snapshot,
            Some(vec![99]),
            &dir.path().join("export3"),
            &source_images,
            None,
        )
        .expect_err("no collection kept");
        assert!(error.message.contains("at least one valid collection"));
    }
}
