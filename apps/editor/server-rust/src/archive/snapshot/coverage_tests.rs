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
    assert!(!table_exists(&Connection::open_in_memory().expect("memory"), "x").expect("lookup"));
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
