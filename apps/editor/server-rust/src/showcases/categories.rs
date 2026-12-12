//! The shared Category pool: list, get-or-create, rename, and delete while a
//! label is unplaced.
//!
//! One Showcase places each pool label once. A placement holds the label's
//! Notes, Groupings and Catalog entries; deleting a label is refused while any
//! placement still points at it.

use rusqlite::{Connection, Row, params};

use super::model::{Category, NodeRow, is_unique_violation, normalize_name};
use crate::db::{DbError, classify};

/// One Showcase places each pool label once, whether it is adding, re-binding,
/// or copying a subtree.
pub(crate) const CATEGORY_ALREADY_PLACED: &str = "This category is already in the showcase.";

const CATEGORY_SELECT: &str = "SELECT
        categories.id,
        categories.name,
        categories.created_at,
        categories.updated_at,
        (SELECT COUNT(DISTINCT showcase_nodes.showcase_id)
           FROM showcase_nodes
           WHERE showcase_nodes.category_id = categories.id) AS showcase_count
      FROM categories";

fn map_category(row: &Row<'_>) -> rusqlite::Result<Category> {
    Ok(Category {
        id: row.get(0)?,
        name: row.get(1)?,
        created_at: row.get(2)?,
        updated_at: row.get(3)?,
        showcase_count: row.get(4)?,
    })
}

pub(crate) fn list_categories(conn: &Connection) -> Result<Vec<Category>, DbError> {
    let mut stmt = conn
        .prepare(&format!(
            "{CATEGORY_SELECT} ORDER BY categories.name COLLATE NOCASE ASC, categories.id ASC"
        ))
        .map_err(classify)?;
    let rows: Vec<Category> = stmt
        .query_map([], map_category)
        .map_err(classify)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(classify)?;
    Ok(rows)
}

fn find_category_by_name(conn: &Connection, name: &str) -> Result<Option<Category>, DbError> {
    let mut stmt = conn
        .prepare(&format!(
            "{CATEGORY_SELECT} WHERE categories.name = ?1 COLLATE NOCASE"
        ))
        .map_err(classify)?;
    match stmt.query_row(params![name], map_category) {
        Ok(category) => Ok(Some(category)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

pub(crate) fn get_category(conn: &Connection, id: i64) -> Result<Option<Category>, DbError> {
    let mut stmt = conn
        .prepare(&format!("{CATEGORY_SELECT} WHERE categories.id = ?1"))
        .map_err(classify)?;
    match stmt.query_row(params![id], map_category) {
        Ok(category) => Ok(Some(category)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(classify(error)),
    }
}

/// Resolve a pool label by name, inserting it when the name is new. An existing
/// label wins on a case-insensitive match and keeps its own spelling.
fn get_or_create_category(conn: &Connection, name: &str) -> Result<Category, DbError> {
    let normalized = normalize_name(name);
    if normalized.is_empty() {
        return Err(DbError::Failed("Category name is required.".to_owned()));
    }
    if let Some(existing) = find_category_by_name(conn, &normalized)? {
        return Ok(existing);
    }
    match conn.execute(
        "INSERT INTO categories (name, created_at, updated_at)
         VALUES (?1, datetime('now'), datetime('now'))",
        params![normalized],
    ) {
        Ok(_) => {
            let id = conn.last_insert_rowid();
            get_category(conn, id)?
                .ok_or_else(|| DbError::Failed("Category not found.".to_owned()))
        }
        // Another writer created the same name first: adopt its label.
        Err(error) if is_unique_violation(&error) => find_category_by_name(conn, &normalized)?
            .ok_or_else(|| DbError::Failed("Category not found.".to_owned())),
        Err(error) => Err(classify(error)),
    }
}

pub fn create_category(conn: &mut Connection, name: &str) -> Result<Category, DbError> {
    get_or_create_category(conn, name)
}

pub fn rename_category(
    conn: &mut Connection,
    id: i64,
    name: &str,
) -> Result<Category, DbError> {
    let normalized = normalize_name(name);
    if normalized.is_empty() {
        return Err(DbError::Failed("Category name is required.".to_owned()));
    }
    match conn.execute(
        "UPDATE categories SET name = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![normalized, id],
    ) {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => {
            return Err(DbError::Failed(
                "A category with this name already exists.".to_owned(),
            ));
        }
        Err(error) => return Err(classify(error)),
    }
    // The route checks existence first; a missing row surfaces as not found.
    get_category(conn, id)?.ok_or_else(|| DbError::Failed("Category not found.".to_owned()))
}

/// Point one Category Placement at a pool label. Only this Showcase changes:
/// a new name creates a label, an existing name reuses it, and the label left
/// behind is pruned when this was its last placement. A label the Showcase
/// already places is refused, since one Showcase places each label once.
pub(crate) fn set_category_placement_label(
    conn: &mut Connection,
    existing: &NodeRow,
    name: &str,
) -> Result<(), DbError> {
    let tx = conn.transaction().map_err(classify)?;
    let target = get_or_create_category(&tx, name)?;
    if existing.category_id == Some(target.id) {
        tx.commit().map_err(classify)?;
        return Ok(());
    }
    // The partial unique index on (showcase_id, category_id) enforces "one
    // placement per label per Showcase"; its violation reads as a clash.
    match tx.execute(
        "UPDATE showcase_nodes SET category_id = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![target.id, existing.id],
    ) {
        Ok(_) => {}
        Err(error) if is_unique_violation(&error) => {
            return Err(DbError::Failed(
                CATEGORY_ALREADY_PLACED.to_owned(),
            ));
        }
        Err(error) => return Err(classify(error)),
    }
    if let Some(old_category_id) = existing.category_id {
        tx.execute(
            "DELETE FROM categories
             WHERE id = ?1
               AND NOT EXISTS (SELECT 1 FROM showcase_nodes WHERE category_id = ?1)",
            params![old_category_id],
        )
        .map_err(classify)?;
    }
    tx.commit().map_err(classify)?;
    Ok(())
}

/// Delete a label only while no Showcase places it. A used label stays in the
/// pool; removing its last placement first makes it deletable.
pub fn delete_category(conn: &mut Connection, id: i64) -> Result<(), DbError> {
    let Some(category) = get_category(conn, id)? else {
        return Err(DbError::Failed("Category not found.".to_owned()));
    };
    if category.showcase_count > 0 {
        let noun = if category.showcase_count == 1 {
            "showcase"
        } else {
            "showcases"
        };
        return Err(DbError::Failed(format!(
            "This category is placed in {} {noun}.",
            category.showcase_count
        )));
    }
    conn.execute("DELETE FROM categories WHERE id = ?1", params![id])
        .map_err(classify)?;
    Ok(())
}
