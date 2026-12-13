//! The shared Category pool: list, get-or-create, rename, and delete while a
//! label is unplaced.
//!
//! One Showcase places each pool label once. A placement holds the label's
//! Notes, Groupings and Catalog entries; deleting a label is refused while any
//! placement still points at it.

use rusqlite::{params, Connection, Row};

use super::model::{is_unique_violation, normalize_name, Category, NodeRow};
use crate::db::{classify, DbError};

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
            get_category(conn, id)?.ok_or_else(|| DbError::Failed("Category not found.".to_owned()))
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

pub fn rename_category(conn: &mut Connection, id: i64, name: &str) -> Result<Category, DbError> {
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
            return Err(DbError::Failed(CATEGORY_ALREADY_PLACED.to_owned()));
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

#[cfg(test)]
mod coverage_tests {
    use super::*;

    fn tree() -> Connection {
        let conn = Connection::open_in_memory().expect("memory db");
        conn.execute_batch(
            "CREATE TABLE categories (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             CREATE UNIQUE INDEX idx_categories_name_nocase
               ON categories(name COLLATE NOCASE);
             CREATE TABLE showcases (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL
             );
             CREATE TABLE showcase_nodes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               showcase_id INTEGER NOT NULL,
               parent_node_id INTEGER,
               node_type TEXT NOT NULL,
               category_id INTEGER,
               name TEXT,
               note_id INTEGER,
               cover_note_id INTEGER,
               position INTEGER,
               updated_at TEXT DEFAULT (datetime('now'))
             );
             CREATE UNIQUE INDEX idx_showcase_nodes_category_once
               ON showcase_nodes(showcase_id, category_id) WHERE node_type = 'category';

             INSERT INTO categories (id, name) VALUES (1, 'A'), (2, 'B'), (3, 'Unused'), (4, 'D');
             INSERT INTO showcases (id, name) VALUES (1, 'One'), (2, 'Two');
             INSERT INTO showcase_nodes (id, showcase_id, node_type, category_id, position)
               VALUES (10, 1, 'category', 1, 1), (11, 2, 'category', 2, 1),
                      (12, 1, 'category', 2, 2);",
        )
        .expect("schema");
        conn
    }

    fn placed_node() -> NodeRow {
        NodeRow {
            id: 10,
            showcase_id: 1,
            parent_node_id: None,
            node_type: "category".to_owned(),
            category_id: Some(1),
            name: None,
            note_id: None,
            cover_note_id: None,
            position: Some(1),
            catalog_number: None,
            denomination: None,
            issue_date: None,
            source: None,
            notes: None,
        }
    }

    #[test]
    fn create_requires_a_name_and_adopts_existing_labels() {
        let mut conn = tree();
        assert_eq!(
            create_category(&mut conn, "  ").unwrap_err().user_message(),
            "Category name is required."
        );
        let existing = create_category(&mut conn, "a").expect("existing");
        assert_eq!((existing.id, existing.name.as_str()), (1, "A"));
        let created = create_category(&mut conn, "C").expect("created");
        assert_eq!(created.name, "C");
    }

    #[test]
    fn rename_refuses_blank_missing_and_duplicate_names() {
        let mut conn = tree();
        assert_eq!(
            rename_category(&mut conn, 1, " ")
                .unwrap_err()
                .user_message(),
            "Category name is required."
        );
        assert_eq!(
            rename_category(&mut conn, 99, "X")
                .unwrap_err()
                .user_message(),
            "Category not found."
        );
        assert_eq!(
            rename_category(&mut conn, 1, "b")
                .unwrap_err()
                .user_message(),
            "A category with this name already exists."
        );
        assert_eq!(
            rename_category(&mut conn, 1, "Renamed")
                .expect("rename")
                .name,
            "Renamed"
        );
    }

    #[test]
    fn placing_the_same_label_commits_without_a_write() {
        let mut conn = tree();
        set_category_placement_label(&mut conn, &placed_node(), "a").expect("same");
        let still: Option<i64> = conn
            .query_row(
                "SELECT category_id FROM showcase_nodes WHERE id = 10",
                [],
                |row| row.get(0),
            )
            .expect("query");
        assert_eq!(still, Some(1));
    }

    #[test]
    fn placing_a_new_or_existing_label_prunes_the_old_one() {
        let mut conn = tree();
        set_category_placement_label(&mut conn, &placed_node(), "Fresh").expect("new");
        let label: i64 = conn
            .query_row(
                "SELECT category_id FROM showcase_nodes WHERE id = 10",
                [],
                |row| row.get(0),
            )
            .expect("query");
        let name: String = conn
            .query_row(
                "SELECT name FROM categories WHERE id = ?1",
                params![label],
                |row| row.get(0),
            )
            .expect("name");
        assert_eq!(name, "Fresh");
        assert!(get_category(&conn, 1).expect("lookup").is_none());

        let mut conn = tree();
        set_category_placement_label(&mut conn, &placed_node(), "d").expect("existing");
        let label: i64 = conn
            .query_row(
                "SELECT category_id FROM showcase_nodes WHERE id = 10",
                [],
                |row| row.get(0),
            )
            .expect("query");
        assert_eq!(label, 4);
        assert!(get_category(&conn, 1).expect("lookup").is_none());
    }

    #[test]
    fn placing_a_label_already_in_the_showcase_is_refused() {
        let mut conn = tree();
        let error = set_category_placement_label(&mut conn, &placed_node(), "B")
            .expect_err("already placed");
        assert_eq!(error.user_message(), CATEGORY_ALREADY_PLACED);
        let label: Option<i64> = conn
            .query_row(
                "SELECT category_id FROM showcase_nodes WHERE id = 10",
                [],
                |row| row.get(0),
            )
            .expect("query");
        assert_eq!(label, Some(1));
    }

    #[test]
    fn delete_reports_missing_and_counts_placements() {
        let conn = tree();
        let mut conn = conn;
        assert_eq!(
            delete_category(&mut conn, 99).unwrap_err().user_message(),
            "Category not found."
        );
        assert_eq!(
            delete_category(&mut conn, 1).unwrap_err().user_message(),
            "This category is placed in 1 showcase."
        );
        assert_eq!(
            delete_category(&mut conn, 2).unwrap_err().user_message(),
            "This category is placed in 2 showcases."
        );
        delete_category(&mut conn, 3).expect("unused label deletes");
        assert!(get_category(&conn, 3).expect("lookup").is_none());
    }
}
