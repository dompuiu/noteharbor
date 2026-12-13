//! Import pipeline: stage the uploaded archive on disk, then merge it into
//! the live database in a single transaction.

use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::path::{Path, PathBuf};

use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use serde_json::Value;

use super::parse::parse_import_mode;
use super::snapshot::{
    column_names, parse_image_records, remap_reference, showcase_table_names_present, table_exists,
    to_fs_path, to_posix, CopyEntry, NodeRow,
};
use super::{db_failed, io_failed, zip_failed, ArchiveError, IMAGE_API_PREFIX};

fn sqlite_literal(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

/// Consistent point-in-time copy of the live database (the `backupDatabase`
/// counterpart; `VACUUM INTO` copies and compacts in one step).
pub fn snapshot_live_database(conn: &Connection, snapshot_path: &Path) -> Result<(), ArchiveError> {
    if let Some(parent) = snapshot_path.parent() {
        std::fs::create_dir_all(parent).map_err(io_failed)?;
    }
    conn.execute_batch(&format!(
        "VACUUM INTO {}",
        sqlite_literal(&snapshot_path.to_string_lossy())
    ))
    .map_err(db_failed)?;
    Ok(())
}

pub fn extract_archive(zip_path: &Path, output_dir: &Path) -> Result<(), ArchiveError> {
    let file = File::open(zip_path).map_err(io_failed)?;
    let mut archive = zip::ZipArchive::new(file).map_err(zip_failed)?;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(zip_failed)?;
        let Some(destination) = entry.enclosed_name() else {
            return Err(ArchiveError::internal(
                "Archive contains invalid file paths.",
            ));
        };
        let destination = output_dir.join(destination);
        if entry.is_dir() {
            std::fs::create_dir_all(&destination).map_err(io_failed)?;
            continue;
        }
        if let Some(parent) = destination.parent() {
            std::fs::create_dir_all(parent).map_err(io_failed)?;
        }
        let mut output = File::create(&destination).map_err(io_failed)?;
        std::io::copy(&mut entry, &mut output).map_err(io_failed)?;
    }
    Ok(())
}

pub fn find_archive_data_dir(root: &Path) -> Option<PathBuf> {
    let mut queue = vec![root.to_path_buf()];
    let mut visited = HashSet::new();
    while let Some(current) = queue.pop() {
        if !visited.insert(current.clone()) {
            continue;
        }
        if current.join("banknotes.db").is_file() && current.join("images").is_dir() {
            return Some(current);
        }
        let Ok(entries) = std::fs::read_dir(&current) else {
            continue;
        };
        for entry in entries.filter_map(Result::ok) {
            if entry.path().is_dir() {
                queue.push(entry.path());
            }
        }
    }
    None
}

pub fn verify_database_file(path: &Path) -> Result<(), ArchiveError> {
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|error| ArchiveError::internal(error.to_string()))?;
    conn.execute_batch("PRAGMA foreign_keys = ON")
        .map_err(db_failed)?;
    let mut stmt = conn
        .prepare(
            "SELECT name FROM sqlite_master
             WHERE type = 'table' AND name IN ('banknotes', 'tags', 'banknote_tags')",
        )
        .map_err(db_failed)?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(db_failed)?;
    let mut tables = HashSet::new();
    for name in rows {
        tables.insert(name.map_err(db_failed)?);
    }
    if !(tables.contains("banknotes")
        && tables.contains("tags")
        && tables.contains("banknote_tags"))
    {
        return Err(ArchiveError::internal(
            "Archive database is missing required tables.",
        ));
    }
    conn.query_row("SELECT COUNT(*) FROM banknotes", [], |row| {
        row.get::<_, i64>(0)
    })
    .map_err(db_failed)?;
    Ok(())
}

// ---------------------------------------------------------------------------
// In-place import merge (single transaction on the live database)
// ---------------------------------------------------------------------------

fn copy_referenced_image(
    source_images_dir: &Path,
    target_images_dir: &Path,
    from_relative: &str,
    to_relative: &str,
) -> Result<(), ArchiveError> {
    let source = to_fs_path(source_images_dir, from_relative);
    if !source.is_file() {
        return Ok(());
    }
    let target = to_fs_path(target_images_dir, to_relative);
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent).map_err(io_failed)?;
    }
    std::fs::copy(&source, &target).map_err(io_failed)?;
    Ok(())
}

fn rewrite_image_records_for_import(
    images: Vec<Value>,
    archive_note_id: i64,
    staged_note_id: i64,
) -> (Vec<Value>, Vec<CopyEntry>) {
    let mut copy_plan = Vec::new();
    let mut rewritten = Vec::new();
    for image in images {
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
        let relative = to_posix(&local[IMAGE_API_PREFIX.len()..]);
        let mut target_relative = relative.clone();
        let note_prefix = format!("notes/{archive_note_id}/");
        if let Some(suffix) = relative.strip_prefix(&note_prefix) {
            target_relative = format!("notes/{staged_note_id}/{suffix}");
        }
        copy_plan.push(CopyEntry {
            from_relative: relative,
            to_relative: target_relative.clone(),
        });
        let mut updated = obj;
        updated.insert(
            "localPath".to_owned(),
            Value::String(format!("{IMAGE_API_PREFIX}{target_relative}")),
        );
        rewritten.push(Value::Object(updated));
    }
    (rewritten, copy_plan)
}

fn list_archive_collections(archive: &Connection) -> Result<Vec<(i64, String)>, ArchiveError> {
    if !table_exists(archive, "collections")? {
        return Err(ArchiveError::internal(
            "Archive must include collections metadata.",
        ));
    }
    let mut stmt = archive
        .prepare("SELECT id, name FROM collections ORDER BY id ASC")
        .map_err(db_failed)?;
    let rows = stmt
        .query_map([], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, Option<String>>(1)?))
        })
        .map_err(db_failed)?;
    let mut collections = Vec::new();
    for row in rows {
        let (id, name) = row.map_err(db_failed)?;
        let name = name.unwrap_or_default().trim().to_owned();
        if !name.is_empty() {
            collections.push((id, name));
        }
    }
    if collections.is_empty() {
        return Err(ArchiveError::internal("Archive contains no collections."));
    }
    Ok(collections)
}

fn list_archive_tags_by_note(
    archive: &Connection,
    archive_collection_id: i64,
) -> Result<HashMap<i64, Vec<String>>, ArchiveError> {
    let mut stmt = archive
        .prepare(
            "SELECT bt.banknote_id AS banknote_id, t.name AS name
             FROM banknote_tags bt
             INNER JOIN tags t ON t.id = bt.tag_id
             INNER JOIN banknotes b ON b.id = bt.banknote_id
             WHERE b.collection_id = ?1
             ORDER BY bt.banknote_id ASC, t.name COLLATE NOCASE ASC",
        )
        .map_err(db_failed)?;
    let rows = stmt
        .query_map(params![archive_collection_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, Option<String>>(1)?))
        })
        .map_err(db_failed)?;
    let mut by_note: HashMap<i64, Vec<String>> = HashMap::new();
    for row in rows {
        let (note_id, name) = row.map_err(db_failed)?;
        let name = name.unwrap_or_default().trim().to_owned();
        if note_id != 0 && !name.is_empty() {
            by_note.entry(note_id).or_default().push(name);
        }
    }
    Ok(by_note)
}

#[derive(Debug, Clone, Default)]
struct FullNodeRow {
    id: i64,
    node_type: String,
    name: Option<String>,
    position: Option<i64>,
    catalog_number: Option<String>,
    denomination: Option<String>,
    issue_date: Option<String>,
    source: Option<String>,
    notes: Option<String>,
}

#[allow(clippy::too_many_lines)]
fn import_showcases(
    tx: &rusqlite::Transaction<'_>,
    archive: &Connection,
    note_map: &HashMap<i64, i64>,
) -> Result<(), ArchiveError> {
    let showcase_rows: Vec<(i64, String)> = {
        let mut stmt = archive
            .prepare("SELECT id, name FROM showcases ORDER BY display_order ASC, id ASC")
            .map_err(db_failed)?;
        let rows = stmt
            .query_map([], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };
    if showcase_rows.is_empty() {
        return Ok(());
    }

    for (_, name) in &showcase_rows {
        tx.execute(
            "DELETE FROM showcases WHERE lower(name) = lower(?1)",
            params![name],
        )
        .map_err(db_failed)?;
    }

    let archive_ids: Vec<i64> = showcase_rows.iter().map(|(id, _)| *id).collect();
    let placeholders = archive_ids
        .iter()
        .map(|_| "?")
        .collect::<Vec<_>>()
        .join(", ");
    let node_rows: Vec<NodeRow> = {
        let mut stmt = archive
            .prepare(&format!(
                "SELECT id, showcase_id, parent_node_id, category_id, note_id, cover_note_id
                 FROM showcase_nodes WHERE showcase_id IN ({placeholders})
                 ORDER BY position ASC, id ASC"
            ))
            .map_err(db_failed)?;
        let params: Vec<&dyn rusqlite::ToSql> = archive_ids
            .iter()
            .map(|id| id as &dyn rusqlite::ToSql)
            .collect();
        #[allow(clippy::type_complexity)]
        let rows = stmt
            .query_map(params.as_slice(), |row| {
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
    };

    // Node rows also carry node_type/name/position and, on a catalog-aware
    // archive, the entry metadata. An older archive has no metadata columns,
    // so they are feature-detected. Notes arrived after the other metadata
    // columns, so an archive from that version keeps its catalog fields and
    // imports the notes as empty.
    let node_columns = column_names(archive, "showcase_nodes")?;
    let carries_metadata = ["catalog_number", "denomination", "issue_date", "source"]
        .iter()
        .all(|column| node_columns.contains(*column));
    let metadata_select = if carries_metadata {
        if node_columns.contains("notes") {
            "catalog_number, denomination, issue_date, source, notes"
        } else {
            "catalog_number, denomination, issue_date, source, NULL"
        }
    } else {
        "NULL, NULL, NULL, NULL, NULL"
    };
    let full_nodes: Vec<FullNodeRow> = {
        let mut stmt = archive
            .prepare(&format!(
                "SELECT id, node_type, name, position, {metadata_select}
                 FROM showcase_nodes
                 WHERE showcase_id IN ({placeholders}) ORDER BY position ASC, id ASC"
            ))
            .map_err(db_failed)?;
        let params: Vec<&dyn rusqlite::ToSql> = archive_ids
            .iter()
            .map(|id| id as &dyn rusqlite::ToSql)
            .collect();
        let rows = stmt
            .query_map(params.as_slice(), |row| {
                Ok(FullNodeRow {
                    id: row.get(0)?,
                    node_type: row.get(1)?,
                    name: row.get(2)?,
                    position: row.get(3)?,
                    catalog_number: row.get(4)?,
                    denomination: row.get(5)?,
                    issue_date: row.get(6)?,
                    source: row.get(7)?,
                    notes: row.get(8)?,
                })
            })
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };

    let mut category_ids: Vec<i64> = node_rows.iter().filter_map(|row| row.category_id).collect();
    category_ids.sort_unstable();
    category_ids.dedup();
    let mut category_map: HashMap<i64, i64> = HashMap::new();
    for archive_category_id in category_ids {
        let archive_name: Option<String> = archive
            .query_row(
                "SELECT name FROM categories WHERE id = ?1",
                params![archive_category_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(db_failed)?
            .flatten();
        let name = archive_name.unwrap_or_default().trim().to_owned();
        if name.is_empty() {
            continue;
        }
        let existing: Option<i64> = tx
            .query_row(
                "SELECT id FROM categories WHERE lower(name) = lower(?1) ORDER BY id ASC LIMIT 1",
                params![name],
                |row| row.get(0),
            )
            .optional()
            .map_err(db_failed)?;
        let staged_id = match existing {
            Some(id) => id,
            None => {
                tx.execute(
                    "INSERT INTO categories (name, created_at, updated_at)
                     VALUES (?1, datetime('now'), datetime('now'))",
                    params![name],
                )
                .map_err(db_failed)?;
                tx.last_insert_rowid()
            }
        };
        category_map.insert(archive_category_id, staged_id);
    }

    let mut showcase_map: HashMap<i64, i64> = HashMap::new();
    for (archive_id, name) in &showcase_rows {
        tx.execute(
            "INSERT INTO showcases (name, display_order, created_at, updated_at)
             VALUES (?1, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM showcases),
                     datetime('now'), datetime('now'))",
            params![name],
        )
        .map_err(db_failed)?;
        showcase_map.insert(*archive_id, tx.last_insert_rowid());
    }

    let full_by_id: HashMap<i64, FullNodeRow> =
        full_nodes.into_iter().map(|node| (node.id, node)).collect();
    let mut node_map: HashMap<i64, i64> = HashMap::new();
    for row in &node_rows {
        let full = full_by_id.get(&row.id).cloned().unwrap_or(FullNodeRow {
            node_type: "grouping".to_owned(),
            ..FullNodeRow::default()
        });
        tx.execute(
            "INSERT INTO showcase_nodes (
               showcase_id, parent_node_id, node_type, category_id, name,
               note_id, cover_note_id, catalog_number, denomination, issue_date,
               source, notes, position, created_at, updated_at
             ) VALUES (
               ?1, NULL, ?2, NULL, ?3, NULL, NULL, ?5, ?6, ?7, ?8, ?9, ?4,
               datetime('now'), datetime('now')
             )",
            params![
                remap_reference(&showcase_map, row.showcase_id),
                full.node_type,
                full.name,
                full.position,
                full.catalog_number,
                full.denomination,
                full.issue_date,
                full.source,
                full.notes,
            ],
        )
        .map_err(db_failed)?;
        node_map.insert(row.id, tx.last_insert_rowid());
    }
    for row in &node_rows {
        tx.execute(
            "UPDATE showcase_nodes
             SET parent_node_id = ?1, category_id = ?2, note_id = ?3, cover_note_id = ?4
             WHERE id = ?5",
            params![
                remap_reference(&node_map, row.parent_node_id),
                remap_reference(&category_map, row.category_id),
                remap_reference(note_map, row.note_id),
                remap_reference(note_map, row.cover_note_id),
                node_map.get(&row.id),
            ],
        )
        .map_err(db_failed)?;
    }

    Ok(())
}

/// Wipes every user row (and the autoincrement counters) so a `replace`
/// import restarts ids from 1 — the in-place counterpart of staging from a
/// freshly initialized database.
pub const WIPE_SQL: &str = "DELETE FROM showcase_nodes;
         DELETE FROM showcases;
         DELETE FROM categories;
         DELETE FROM banknote_tags;
         DELETE FROM banknotes;
         DELETE FROM tags;
         DELETE FROM collections;
         DELETE FROM sqlite_sequence;";

pub fn wipe_live_data(conn: &Connection) -> Result<(), ArchiveError> {
    conn.execute_batch(WIPE_SQL).map_err(db_failed)?;
    Ok(())
}

/// Clears the whole workspace in one transaction and resets the image store
/// — the in-place counterpart of swapping in a freshly initialized data dir.
/// Slide previews are derived copies of the note images. Every path that
/// replaces the live image store clears them so a wiped note cannot leave its
/// preview behind.
fn clear_preview_cache(data_dir: &Path) -> Result<(), ArchiveError> {
    let previews_dir = data_dir.join("cache").join("images");
    if previews_dir.exists() {
        std::fs::remove_dir_all(&previews_dir).map_err(io_failed)?;
    }
    Ok(())
}

pub fn clear_live_data(conn: &mut Connection, data_dir: &Path) -> Result<(), ArchiveError> {
    let tx = conn.transaction().map_err(db_failed)?;
    tx.execute_batch(WIPE_SQL).map_err(db_failed)?;
    tx.commit().map_err(db_failed)?;
    let notes_dir = data_dir.join("images").join("notes");
    if notes_dir.exists() {
        std::fs::remove_dir_all(&notes_dir).map_err(io_failed)?;
    }
    clear_preview_cache(data_dir)?;
    std::fs::create_dir_all(data_dir.join("images")).map_err(io_failed)?;
    std::fs::create_dir_all(&notes_dir).map_err(io_failed)?;
    Ok(())
}

/// One note row read from the archive database, in the shape the merge
/// inserts. `display_order` is not carried: incoming notes are renumbered
/// 1..N in the order they are read.
struct ArchiveNoteRow {
    id: i64,
    denomination: Option<String>,
    issue_date: Option<String>,
    catalog_number: Option<String>,
    grading_company: Option<String>,
    grade: Option<String>,
    watermark: Option<String>,
    serial: Option<String>,
    url: Option<String>,
    notes: Option<String>,
    scraped_data: Option<String>,
    images: Option<String>,
    created_at: Option<String>,
    updated_at: Option<String>,
    owned: Option<i64>,
}

/// Removes the live collection already carrying `name` (same-name collections
/// are replaced) and returns the note ids it deleted so merge mode can drop
/// their image directories after commit.
fn delete_existing_collection(
    tx: &rusqlite::Transaction<'_>,
    name: &str,
) -> Result<Vec<i64>, ArchiveError> {
    let existing: Option<i64> = tx
        .query_row(
            "SELECT id FROM collections WHERE lower(name) = lower(?1) ORDER BY id ASC LIMIT 1",
            params![name],
            |row| row.get(0),
        )
        .optional()
        .map_err(db_failed)?;
    let Some(existing_id) = existing else {
        return Ok(Vec::new());
    };

    let removed_note_ids: Vec<i64> = {
        let mut stmt = tx
            .prepare("SELECT id FROM banknotes WHERE collection_id = ?1 ORDER BY id ASC")
            .map_err(db_failed)?;
        let rows = stmt
            .query_map(params![existing_id], |row| row.get(0))
            .map_err(db_failed)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)?
    };
    tx.execute(
        "DELETE FROM banknote_tags
         WHERE banknote_id IN (SELECT id FROM banknotes WHERE collection_id = ?1)",
        params![existing_id],
    )
    .map_err(db_failed)?;
    tx.execute(
        "DELETE FROM banknotes WHERE collection_id = ?1",
        params![existing_id],
    )
    .map_err(db_failed)?;
    tx.execute(
        "DELETE FROM tags WHERE collection_id = ?1",
        params![existing_id],
    )
    .map_err(db_failed)?;
    tx.execute(
        "DELETE FROM banknote_tags
         WHERE tag_id NOT IN (SELECT id FROM tags)
            OR banknote_id NOT IN (SELECT id FROM banknotes)",
        [],
    )
    .map_err(db_failed)?;
    tx.execute(
        "DELETE FROM collections WHERE id = ?1",
        params![existing_id],
    )
    .map_err(db_failed)?;
    Ok(removed_note_ids)
}

/// Inserts the incoming collection, appending it after the current manual
/// order, and returns its new live id.
fn insert_live_collection(tx: &rusqlite::Transaction<'_>, name: &str) -> Result<i64, ArchiveError> {
    tx.execute(
        "INSERT INTO collections (name, created_at, updated_at)
         VALUES (?1, datetime('now'), datetime('now'))",
        params![name],
    )
    .map_err(db_failed)?;
    let new_collection_id = tx.last_insert_rowid();
    // New collections append after the current manual order.
    tx.execute(
        "UPDATE collections SET display_order =
           (SELECT COALESCE(MAX(display_order), 0) + 1 FROM collections
            WHERE id != ?1) WHERE id = ?1",
        params![new_collection_id],
    )
    .map_err(db_failed)?;
    Ok(new_collection_id)
}

/// Reads one collection's notes in display order, folding the `owned` column
/// in for old archives.
fn read_archive_notes(
    archive: &Connection,
    archive_collection_id: i64,
    owned_select: &str,
) -> Result<Vec<ArchiveNoteRow>, ArchiveError> {
    let mut stmt = archive
        .prepare(&format!(
            "SELECT id, denomination, issue_date, catalog_number,
                    grading_company, grade, watermark, serial, url, notes,
                    scraped_data, images, created_at, updated_at, {owned_select}
             FROM banknotes WHERE collection_id = ?1
             ORDER BY display_order ASC, id ASC"
        ))
        .map_err(db_failed)?;
    let rows = stmt
        .query_map(params![archive_collection_id], |row| {
            Ok(ArchiveNoteRow {
                id: row.get(0)?,
                denomination: row.get(1)?,
                issue_date: row.get(2)?,
                catalog_number: row.get(3)?,
                grading_company: row.get(4)?,
                grade: row.get(5)?,
                watermark: row.get(6)?,
                serial: row.get(7)?,
                url: row.get(8)?,
                notes: row.get(9)?,
                scraped_data: row.get(10)?,
                images: row.get(11)?,
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
                owned: row.get(14)?,
            })
        })
        .map_err(db_failed)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_failed)
}

/// Inserts one archive note into the live collection, renumbered 1..N.
/// Images are set empty and rewritten once the new note id exists.
fn insert_archive_note(
    tx: &rusqlite::Transaction<'_>,
    new_collection_id: i64,
    display_order: i64,
    note: &ArchiveNoteRow,
) -> Result<i64, ArchiveError> {
    tx.execute(
        "INSERT INTO banknotes (
           collection_id, display_order, denomination, issue_date,
           catalog_number, grading_company, grade, watermark, serial,
           url, notes, scraped_data, images, created_at, updated_at, owned
         ) VALUES (
           ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, '[]',
           COALESCE(?13, datetime('now')), COALESCE(?14, datetime('now')),
           COALESCE(?15, 1)
         )",
        params![
            new_collection_id,
            display_order,
            note.denomination,
            note.issue_date,
            note.catalog_number,
            note.grading_company,
            note.grade,
            note.watermark,
            note.serial,
            note.url,
            note.notes,
            note.scraped_data,
            note.created_at,
            note.updated_at,
            note.owned,
        ],
    )
    .map_err(db_failed)?;
    Ok(tx.last_insert_rowid())
}

/// Recreates the note's tags in the live collection and links them to the note.
fn copy_note_tags(
    tx: &rusqlite::Transaction<'_>,
    collection_id: i64,
    note_id: i64,
    tag_names: &[String],
) -> Result<(), ArchiveError> {
    for tag_name in tag_names {
        tx.execute(
            "INSERT OR IGNORE INTO tags (name, collection_id) VALUES (?1, ?2)",
            params![tag_name, collection_id],
        )
        .map_err(db_failed)?;
        tx.execute(
            "INSERT OR IGNORE INTO banknote_tags (banknote_id, tag_id)
             SELECT ?1, id FROM tags
             WHERE collection_id = ?2 AND lower(name) = lower(?3)
             ORDER BY id ASC LIMIT 1",
            params![note_id, collection_id, tag_name],
        )
        .map_err(db_failed)?;
    }
    Ok(())
}

/// Copies the archive images the merge referenced into the live image store.
fn copy_planned_images(
    archive_images_dir: &Path,
    live_images_dir: &Path,
    plan: &[CopyEntry],
) -> Result<(), ArchiveError> {
    for entry in plan {
        copy_referenced_image(
            archive_images_dir,
            live_images_dir,
            &entry.from_relative,
            &entry.to_relative,
        )?;
    }
    Ok(())
}

/// Clears derived previews, drops the note image directories the merge
/// orphaned, then copies the archive images the merge referenced.
fn sync_images_after_commit(
    archive_images_dir: &Path,
    live_images_dir: &Path,
    mode: &str,
    removed_note_ids: &[i64],
    image_copy_plan: &[CopyEntry],
) -> Result<(), ArchiveError> {
    // The import replaced or removed note images; any cached preview is now
    // derived from bytes that are no longer live.
    if let Some(data_dir) = live_images_dir.parent() {
        clear_preview_cache(data_dir)?;
    }

    if mode == "replace" {
        let notes_dir = live_images_dir.join("notes");
        if notes_dir.exists() {
            std::fs::remove_dir_all(&notes_dir).map_err(io_failed)?;
        }
        std::fs::create_dir_all(&notes_dir).map_err(io_failed)?;
    } else {
        for note_id in removed_note_ids {
            let dir = live_images_dir.join("notes").join(note_id.to_string());
            if dir.exists() {
                std::fs::remove_dir_all(&dir).map_err(io_failed)?;
            }
        }
    }
    copy_planned_images(archive_images_dir, live_images_dir, image_copy_plan)
}

pub fn merge_archive_into_live(
    live: &mut Connection,
    live_images_dir: &Path,
    archive_data_dir: &Path,
    mode: &str,
) -> Result<(), ArchiveError> {
    let archive_images_dir = archive_data_dir.join("images");
    let archive = Connection::open_with_flags(
        archive_data_dir.join("banknotes.db"),
        OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .map_err(db_failed)?;

    let tx = live.transaction().map_err(db_failed)?;
    if mode == "replace" {
        tx.execute_batch(WIPE_SQL).map_err(db_failed)?;
    }

    let archive_collections = list_archive_collections(&archive)?;
    let mut removed_note_ids = Vec::new();
    let mut image_copy_plan: Vec<CopyEntry> = Vec::new();
    let mut note_map: HashMap<i64, i64> = HashMap::new();
    // Ownership arrived after the first archives: an archive without the
    // column restores its notes unowned, matching the new-note default.
    let archive_note_columns = column_names(&archive, "banknotes")?;
    let owned_select = if archive_note_columns.contains("owned") {
        "owned"
    } else {
        "0"
    };

    for (archive_collection_id, name) in archive_collections {
        removed_note_ids.extend(delete_existing_collection(&tx, &name)?);
        let new_collection_id = insert_live_collection(&tx, &name)?;
        let tags_by_note = list_archive_tags_by_note(&archive, archive_collection_id)?;
        let archive_notes = read_archive_notes(&archive, archive_collection_id, owned_select)?;

        for (offset, note) in archive_notes.into_iter().enumerate() {
            let new_note_id =
                insert_archive_note(&tx, new_collection_id, offset as i64 + 1, &note)?;
            note_map.insert(note.id, new_note_id);

            let (rewritten, copy_plan) = rewrite_image_records_for_import(
                parse_image_records(note.images),
                note.id,
                new_note_id,
            );
            tx.execute(
                "UPDATE banknotes SET images = ?1, updated_at = datetime('now') WHERE id = ?2",
                params![Value::Array(rewritten).to_string(), new_note_id],
            )
            .map_err(db_failed)?;
            image_copy_plan.extend(copy_plan);

            let tag_names = tags_by_note
                .get(&note.id)
                .map(Vec::as_slice)
                .unwrap_or_default();
            copy_note_tags(&tx, new_collection_id, new_note_id, tag_names)?;
        }
    }

    if showcase_table_names_present(&archive)? && showcase_table_names_present(&tx)? {
        import_showcases(&tx, &archive, &note_map)?;
    }
    tx.commit().map_err(db_failed)?;
    drop(archive);
    sync_images_after_commit(
        &archive_images_dir,
        live_images_dir,
        mode,
        &removed_note_ids,
        &image_copy_plan,
    )
}

/// Largest archive upload the import handler will stream to disk (5 GiB).
/// Anything bigger answers 413 as JSON mid-stream instead of buffering.
pub const MAX_ARCHIVE_UPLOAD_BYTES: u64 = 5 * 1024 * 1024 * 1024;

/// Blocking import pipeline: validate the staged zip file and merge it into
/// the live database. The caller stages the upload on disk (never in memory)
/// and keeps that directory alive until this returns. Runs on a blocking thread.
pub fn run_import(
    pool: &crate::DbPool,
    data_dir: &Path,
    upload_path: &Path,
    query_mode: Option<&str>,
    body_mode: Option<&str>,
) -> Result<String, ArchiveError> {
    let stage = tempfile::TempDir::new().map_err(io_failed)?;
    let extracted_root = stage.path().join("extracted");
    std::fs::create_dir_all(&extracted_root).map_err(io_failed)?;
    extract_archive(upload_path, &extracted_root)?;
    let archive_data_dir = find_archive_data_dir(&extracted_root).ok_or_else(|| {
        ArchiveError::internal("Archive must contain a banknotes.db file and an images directory.")
    })?;
    verify_database_file(&archive_data_dir.join("banknotes.db"))?;
    let mode = parse_import_mode(query_mode.or(body_mode))?;
    let mut pooled = pool.get().map_err(|_| ArchiveError::unavailable())?;
    merge_archive_into_live(
        &mut pooled,
        &data_dir.join("images"),
        &archive_data_dir,
        &mode,
    )?;
    Ok(mode)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clear_live_data_removes_derived_preview_cache() {
        let dir = tempfile::tempdir().expect("tempdir");
        let pool = crate::db::open_pool(&dir.path().join("banknotes.db")).expect("pool opens");
        let mut conn = pool.get().expect("connection");
        let previews = dir.path().join("cache").join("images");
        std::fs::create_dir_all(&previews).expect("preview dir");
        std::fs::write(previews.join("plate.webp"), b"preview").expect("preview file");
        let note_images = dir.path().join("images").join("notes").join("1");
        std::fs::create_dir_all(&note_images).expect("note dir");
        std::fs::write(note_images.join("front-full.jpg"), b"image").expect("image file");

        clear_live_data(&mut conn, dir.path()).expect("clears");

        assert!(!previews.exists());
        assert!(dir.path().join("images").join("notes").exists());
    }

    #[test]
    fn verify_rejects_databases_missing_tables() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("banknotes.db");
        Connection::open(&path)
            .expect("open")
            .execute_batch("CREATE TABLE collections (id INTEGER PRIMARY KEY)")
            .expect("seed");
        let error = verify_database_file(&path).expect_err("missing tables");
        assert_eq!(error.status, 500);
        assert_eq!(
            error.message,
            "Archive database is missing required tables."
        );
    }
}

#[cfg(test)]
mod coverage_tests {
    use super::*;
    use std::io::Write;

    fn memory_db(sql: &str) -> Connection {
        let conn = Connection::open_in_memory().expect("memory db");
        conn.execute_batch(sql).expect("schema");
        conn
    }

    fn live_db() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("banknotes.db");
        let pool = crate::db::open_pool(&path).expect("pool");
        drop(pool);
        std::fs::create_dir_all(dir.path().join("images")).expect("images");
        (dir, Connection::open(&path).expect("open"))
    }

    fn archive_with_schema() -> (tempfile::TempDir, Connection) {
        let (dir, conn) = live_db();
        conn.execute_batch("PRAGMA foreign_keys = OFF")
            .expect("pragma");
        (dir, conn)
    }

    fn zip_with(entries: &[(&str, &[u8])]) -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("archive.zip");
        let file = File::create(&path).expect("zip file");
        let mut zip = zip::ZipWriter::new(file);
        for (name, bytes) in entries {
            zip.start_file(*name, zip::write::SimpleFileOptions::default())
                .expect("entry");
            zip.write_all(bytes).expect("bytes");
        }
        zip.finish().expect("finish");
        (dir, path)
    }

    #[test]
    fn snapshot_extract_and_find_helpers_cover_their_edges() {
        let dir = tempfile::tempdir().expect("tempdir");
        let conn = Connection::open_in_memory().expect("memory");
        conn.execute_batch("CREATE TABLE t (id INTEGER); INSERT INTO t VALUES (1);")
            .expect("seed");
        let snapshot = dir.path().join("nested").join("copy.db");
        snapshot_live_database(&conn, &snapshot).expect("snapshot");
        assert!(snapshot.is_file());

        let (_zip_dir, zip) = zip_with(&[
            ("root.txt", b"hello"),
            ("tree/banknotes.db", b"db"),
            ("tree/images/keep.txt", b"image"),
        ]);
        let out = dir.path().join("out");
        extract_archive(&zip, &out).expect("extract");
        assert!(out.join("tree").join("banknotes.db").is_file());
        let found = find_archive_data_dir(&out).expect("data dir");
        assert_eq!(found, out.join("tree"));
        assert!(find_archive_data_dir(&dir.path().join("missing")).is_none());

        let (_zip_dir, bad_zip) = zip_with(&[("../escape.txt", b"no")]);
        assert!(extract_archive(&bad_zip, &out).is_err());

        let (_zip_dir, good_zip) = zip_with(&[("ok.txt", b"ok")]);
        assert!(extract_archive(&good_zip, &out).is_ok());
    }

    #[test]
    fn verify_database_accepts_a_complete_file_and_rejects_junk() {
        let dir = tempfile::tempdir().expect("tempdir");
        let good = dir.path().join("good.db");
        {
            let conn = Connection::open(&good).expect("open");
            conn.execute_batch(
                "CREATE TABLE banknotes (id INTEGER PRIMARY KEY);
                 CREATE TABLE tags (id INTEGER PRIMARY KEY);
                 CREATE TABLE banknote_tags (banknote_id INTEGER, tag_id INTEGER);
                 INSERT INTO banknotes (id) VALUES (1);",
            )
            .expect("schema");
        }
        verify_database_file(&good).expect("complete");

        let junk = dir.path().join("junk.db");
        std::fs::write(&junk, b"not sqlite").expect("junk");
        assert!(verify_database_file(&junk).is_err());
    }

    #[test]
    fn image_copy_and_rewrite_helpers_skip_and_remap_paths() {
        let dir = tempfile::tempdir().expect("tempdir");
        let images = dir.path().join("images");
        std::fs::create_dir_all(images.join("notes").join("1")).expect("source");
        std::fs::write(images.join("notes").join("1").join("front.jpg"), b"x").expect("file");
        let target = dir.path().join("live");
        copy_referenced_image(&images, &target, "notes/1/missing.jpg", "notes/2/x.jpg")
            .expect("missing is fine");
        copy_referenced_image(&images, &target, "notes/1/front.jpg", "notes/2/front.jpg")
            .expect("copy");
        assert!(target.join("notes").join("2").join("front.jpg").is_file());

        let (rewritten, plan) = rewrite_image_records_for_import(
            vec![
                Value::String("plain".to_owned()),
                serde_json::json!({"localPath": "/elsewhere/x.jpg"}),
                serde_json::json!({"localPath": "/api/images/notes/7/front.jpg"}),
                serde_json::json!({"localPath": "/api/images/other.jpg"}),
            ],
            7,
            9,
        );
        assert_eq!(rewritten.len(), 4);
        assert_eq!(plan.len(), 2);
        assert_eq!(plan[0].to_relative, "notes/9/front.jpg");
        assert_eq!(plan[1].to_relative, "other.jpg");
        assert_eq!(rewritten[2]["localPath"], "/api/images/notes/9/front.jpg");
    }

    #[test]
    fn archive_listing_helpers_report_or_skip_bad_rows() {
        let archive = memory_db(
            "CREATE TABLE collections (id INTEGER PRIMARY KEY, name TEXT);
             INSERT INTO collections (id, name) VALUES (1, '  '), (2, 'Good');",
        );
        assert_eq!(
            list_archive_collections(&archive).expect("collections"),
            vec![(2, "Good".to_owned())]
        );
        let empty = memory_db("CREATE TABLE collections (id INTEGER PRIMARY KEY, name TEXT);");
        assert!(list_archive_collections(&empty).is_err());
        let missing = memory_db("CREATE TABLE other (id INTEGER);");
        let error = list_archive_collections(&missing).expect_err("missing collections");
        assert!(error.message.contains("collections metadata"));

        let archive = memory_db(
            "CREATE TABLE banknotes (id INTEGER PRIMARY KEY, collection_id INTEGER);
             CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT);
             CREATE TABLE banknote_tags (banknote_id INTEGER, tag_id INTEGER);
             INSERT INTO banknotes (id, collection_id) VALUES (1, 5), (2, 5);
             INSERT INTO tags (id, name) VALUES (1, '  '), (2, 'Tag'), (3, 'Zero');
             INSERT INTO banknote_tags (banknote_id, tag_id) VALUES (1, 1), (1, 2), (0, 3);",
        );
        let tags = list_archive_tags_by_note(&archive, 5).expect("tags");
        assert_eq!(tags.get(&1), Some(&vec!["Tag".to_owned()]));
    }

    #[test]
    fn merging_an_archive_replaces_same_names_and_copies_everything() {
        let (archive_dir, archive) = archive_with_schema();
        archive
            .execute_batch(
                "INSERT INTO collections (id, name, display_order) VALUES (1, 'Incoming', 1);
                 INSERT INTO banknotes (id, collection_id, display_order, denomination, images, owned)
                   VALUES (5, 1, 1, '10 Lei', '[{\"localPath\":\"/api/images/notes/5/front.jpg\"}]', 1);
                 INSERT INTO tags (id, name, collection_id) VALUES (1, 'Tag', 1);
                 INSERT INTO banknote_tags (banknote_id, tag_id) VALUES (5, 1);

                 INSERT INTO categories (id, name) VALUES (1, 'Cat');
                 INSERT INTO showcases (id, name, display_order) VALUES (1, 'Show', 1);
                 INSERT INTO showcase_nodes
                   (id, showcase_id, parent_node_id, node_type, category_id, name, position, note_id, catalog_number)
                   VALUES (1, 1, NULL, 'category', 1, NULL, 1, NULL, NULL),
                          (2, 1, 1, 'grouping', NULL, 'G', 1, NULL, NULL),
                          (3, 1, 2, 'note', NULL, NULL, 1, 5, NULL),
                          (4, 1, 2, 'catalog_entry', NULL, NULL, 2, NULL, 'P-1');",
            )
            .expect("seed archive");
        let source_image = archive_dir
            .path()
            .join("images")
            .join("notes")
            .join("5")
            .join("front.jpg");
        std::fs::create_dir_all(source_image.parent().expect("parent")).expect("dirs");
        std::fs::write(&source_image, b"jpeg").expect("image");
        drop(archive);

        let (live_dir, mut live) = live_db();
        live.execute_batch(
            "PRAGMA foreign_keys = OFF;
             INSERT INTO collections (id, name, display_order) VALUES (9, 'Incoming', 1);
             INSERT INTO banknotes (id, collection_id, display_order, denomination, images)
               VALUES (90, 9, 1, 'old', '[]');
             INSERT INTO showcases (id, name) VALUES (9, 'Show');",
        )
        .expect("old rows");
        let live_images = live_dir.path().join("images");
        let previews = live_dir.path().join("cache").join("images");
        std::fs::create_dir_all(&previews).expect("previews");
        std::fs::write(previews.join("plate.webp"), b"p").expect("preview");
        let old_note_dir = live_images.join("notes").join("90");
        std::fs::create_dir_all(&old_note_dir).expect("old images");
        std::fs::write(old_note_dir.join("front.jpg"), b"old").expect("old image");

        merge_archive_into_live(&mut live, &live_images, archive_dir.path(), "merge")
            .expect("merge");

        let (collections, notes, tags): (i64, i64, i64) = (
            live.query_row(
                "SELECT COUNT(*) FROM collections WHERE name = 'Incoming'",
                [],
                |row| row.get(0),
            )
            .expect("collections"),
            live.query_row(
                "SELECT COUNT(*) FROM banknotes WHERE denomination = '10 Lei'",
                [],
                |row| row.get(0),
            )
            .expect("notes"),
            live.query_row("SELECT COUNT(*) FROM tags WHERE name = 'Tag'", [], |row| {
                row.get(0)
            })
            .expect("tags"),
        );
        assert_eq!((collections, notes, tags), (1, 1, 1));
        assert!(
            !old_note_dir.exists(),
            "the replaced collection's images go"
        );
        assert!(!previews.exists(), "derived previews are rebuilt");
        let new_note_id: i64 = live
            .query_row(
                "SELECT id FROM banknotes WHERE denomination = '10 Lei'",
                [],
                |row| row.get(0),
            )
            .expect("new note id");
        let copied = live_images
            .join("notes")
            .join(new_note_id.to_string())
            .join("front.jpg");
        assert!(copied.is_file(), "image copied under the new note id");
        let images: String = live
            .query_row(
                "SELECT images FROM banknotes WHERE denomination = '10 Lei'",
                [],
                |row| row.get(0),
            )
            .expect("images");
        assert!(images.contains(&format!("/api/images/notes/{new_note_id}/front.jpg")));
        let showcase: String = live
            .query_row("SELECT name FROM showcases", [], |row| row.get(0))
            .expect("showcase");
        assert_eq!(showcase, "Show");
        let mapped: Option<i64> = live
            .query_row(
                "SELECT note_id FROM showcase_nodes WHERE node_type = 'note'",
                [],
                |row| row.get(0),
            )
            .expect("mapped");
        assert_eq!(mapped, Some(new_note_id));

        // Replace mode wipes the live data and the notes image store first.
        live.execute_batch("INSERT INTO collections (name) VALUES ('Kept?')")
            .expect("extra");
        merge_archive_into_live(&mut live, &live_images, archive_dir.path(), "replace")
            .expect("replace");
        let names: i64 = live
            .query_row(
                "SELECT COUNT(*) FROM collections WHERE name = 'Kept?'",
                [],
                |row| row.get(0),
            )
            .expect("count");
        assert_eq!(names, 0);
    }

    #[test]
    fn run_import_reports_an_archive_without_a_data_dir() {
        let dir = tempfile::tempdir().expect("tempdir");
        let pool = crate::db::open_pool(&dir.path().join("banknotes.db")).expect("pool");
        let (_zip_dir, zip) = zip_with(&[("readme.txt", b"nothing")]);
        let error = run_import(&pool, dir.path(), &zip, None, None).expect_err("no data dir");
        assert!(error.message.contains("banknotes.db"));
    }

    #[test]
    fn an_archive_without_showcase_tables_merges_notes_only() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("banknotes.db");
        let pool = crate::db::open_pool(&path).expect("pool");
        drop(pool);
        {
            let conn = Connection::open(&path).expect("open");
            conn.execute_batch(
                "DROP TABLE showcase_nodes;
                 DROP TABLE showcases;
                 DROP TABLE categories;
                 INSERT INTO collections (id, name) VALUES (1, 'Plain');
                 INSERT INTO banknotes (id, collection_id, display_order, denomination, images)
                   VALUES (1, 1, 1, 'plain', '[]');",
            )
            .expect("schema");
        }
        std::fs::create_dir_all(dir.path().join("images")).expect("images");

        let (live_dir, mut live) = live_db();
        merge_archive_into_live(
            &mut live,
            &live_dir.path().join("images"),
            dir.path(),
            "merge",
        )
        .expect("merge");
        let count: i64 = live
            .query_row("SELECT COUNT(*) FROM banknotes", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 1);
    }
}
