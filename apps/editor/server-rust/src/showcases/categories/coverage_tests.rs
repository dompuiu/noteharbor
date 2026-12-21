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
    let error =
        set_category_placement_label(&mut conn, &placed_node(), "B").expect_err("already placed");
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
