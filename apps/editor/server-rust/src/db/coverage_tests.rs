use super::*;
use crate::AppError;
use rusqlite::Connection;

fn open_memory() -> Connection {
    Connection::open_in_memory().expect("memory db")
}

#[test]
fn db_errors_expose_their_messages_and_map_to_http() {
    assert_eq!(DbError::Unavailable("u".to_owned()).user_message(), "u");
    assert_eq!(DbError::Conflict("c".to_owned()).user_message(), "c");
    assert_eq!(DbError::Failed("f".to_owned()).user_message(), "f");

    assert!(matches!(
        AppError::from(DbError::Unavailable("u".to_owned())),
        AppError::DatabaseUnavailable
    ));
    for (error, expected) in [
        (DbError::Conflict("c".to_owned()), "c"),
        (DbError::Failed("f".to_owned()), "f"),
    ] {
        match AppError::from(error) {
            AppError::Http { status, message } => {
                assert_eq!(status, axum::http::StatusCode::INTERNAL_SERVER_ERROR);
                assert_eq!(message, expected);
            }
            AppError::DatabaseUnavailable => panic!("expected HTTP"),
        }
    }
}

#[test]
fn availability_prefix_covers_every_sqlite_code() {
    for code in [
        ErrorCode::DatabaseBusy,
        ErrorCode::CannotOpen,
        ErrorCode::DatabaseCorrupt,
        ErrorCode::SystemIoFailure,
        ErrorCode::DatabaseLocked,
        ErrorCode::NotADatabase,
        ErrorCode::PermissionDenied,
        ErrorCode::ReadOnly,
    ] {
        assert!(availability_prefix(code).is_some(), "{code:?}");
    }
    assert_eq!(availability_prefix(ErrorCode::InternalMalfunction), None);
}

#[test]
fn classify_marks_read_only_errors_unavailable_and_others_failed() {
    let dir = tempfile::tempdir().expect("tempdir");
    let path = dir.path().join("banknotes.db");
    {
        let conn = Connection::open(&path).expect("open");
        conn.execute_batch("CREATE TABLE t (id INTEGER);")
            .expect("schema");
    }
    let readonly = Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
        .expect("readonly open");
    let error = readonly
        .execute_batch("INSERT INTO t (id) VALUES (1)")
        .expect_err("write refused");
    assert!(matches!(classify(error), DbError::Unavailable(_)));

    let error = open_memory()
        .execute_batch("CREATE TABLE t (id INTEGER); CREATE TABLE t (id INTEGER);")
        .expect_err("duplicate table");
    assert!(matches!(classify(error), DbError::Failed(_)));
}

#[test]
fn table_sql_is_empty_for_a_missing_table() {
    let conn = open_memory();
    assert_eq!(table_sql(&conn, "nope").expect("query"), "");
}

#[test]
fn initialize_backfills_collection_and_note_order() {
    let mut conn = open_memory();
    conn.execute_batch(
        "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             CREATE UNIQUE INDEX idx_collections_name_nocase
               ON collections(name COLLATE NOCASE);
             INSERT INTO collections (id, name) VALUES (4, 'B'), (2, 'A');

             CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               collection_id INTEGER NOT NULL,
               display_order INTEGER,
               denomination TEXT
             );
             INSERT INTO banknotes (id, collection_id, display_order)
               VALUES (1, 2, NULL), (2, 2, 7), (3, 4, NULL);",
    )
    .expect("legacy schema");

    initialize_schema(&mut conn).expect("migrates");

    let order: Vec<(i64, Option<i64>)> = query_all(
        &conn,
        "SELECT id, display_order FROM collections ORDER BY id",
        |row| Ok((row.get(0)?, row.get(1)?)),
    )
    .expect("collections");
    assert_eq!(order, vec![(2, Some(1)), (4, Some(2))]);

    let notes: Vec<(i64, Option<i64>)> = query_all(
        &conn,
        "SELECT id, display_order FROM banknotes ORDER BY id",
        |row| Ok((row.get(0)?, row.get(1)?)),
    )
    .expect("notes");
    assert_eq!(notes, vec![(1, Some(8)), (2, Some(7)), (3, Some(1))]);
}

#[test]
fn no_collections_with_existing_notes_creates_the_default_one() {
    let mut conn = open_memory();
    conn.execute_batch(
        "CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               collection_id INTEGER,
               display_order INTEGER,
               denomination TEXT
             );
             INSERT INTO banknotes (denomination) VALUES ('10 Lei');",
    )
    .expect("legacy notes");

    initialize_schema(&mut conn).expect("migrates");

    let collections: Vec<String> =
        query_all(&conn, "SELECT name FROM collections", |row| row.get(0)).expect("collections");
    assert_eq!(collections, vec!["Default".to_owned()]);
    let linked: i64 = conn
        .query_row(
            "SELECT collection_id FROM banknotes WHERE denomination = '10 Lei'",
            [],
            |row| row.get(0),
        )
        .expect("linked");
    assert_eq!(linked, 1);
}

#[test]
fn legacy_unique_tags_are_scoped_and_deduped() {
    let mut conn = open_memory();
    conn.execute_batch(
        "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               display_order INTEGER
             );
             INSERT INTO collections (id, name, display_order) VALUES (7, 'Only', 1);

             CREATE TABLE banknotes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               collection_id INTEGER,
               display_order INTEGER,
               denomination TEXT
             );
             INSERT INTO banknotes (id, collection_id) VALUES (1, 7);

             CREATE TABLE tags (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL UNIQUE
             );
             INSERT INTO tags (id, name) VALUES (10, 'Foo'), (11, 'foo'), (12, 'Bar');

             CREATE TABLE banknote_tags (
               banknote_id INTEGER NOT NULL,
               tag_id INTEGER NOT NULL,
               PRIMARY KEY (banknote_id, tag_id)
             );
             INSERT INTO banknote_tags (banknote_id, tag_id)
               VALUES (1, 10), (1, 11), (1, 12);",
    )
    .expect("legacy tags");

    initialize_schema(&mut conn).expect("migrates");

    let tags: Vec<(i64, String, i64)> = query_all(
        &conn,
        "SELECT id, name, collection_id FROM tags ORDER BY id",
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )
    .expect("tags");
    assert_eq!(
        tags,
        vec![(10, "Foo".to_owned(), 7), (12, "Bar".to_owned(), 7)]
    );
    let links: Vec<i64> = query_all(
        &conn,
        "SELECT tag_id FROM banknote_tags ORDER BY tag_id",
        |row| row.get(0),
    )
    .expect("links");
    assert_eq!(links, vec![10, 12]);
}

#[test]
fn banknotes_without_the_collection_foreign_key_are_rebuilt() {
    let mut conn = open_memory();
    let legacy = banknotes_definition("banknotes")
        .replace(" REFERENCES collections(id) ON DELETE CASCADE", "");
    conn.execute_batch(&format!(
        "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL
             );
             INSERT INTO collections (id, name) VALUES (1, 'Only');
             {legacy};
             INSERT INTO banknotes (collection_id, denomination, owned)
               VALUES (1, '10 Lei', 1);"
    ))
    .expect("legacy banknotes");

    initialize_schema(&mut conn).expect("migrates");

    let fk: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_foreign_key_list('banknotes')
                 WHERE \"table\" = 'collections' AND \"from\" = 'collection_id'",
            [],
            |row| row.get(0),
        )
        .expect("fk");
    assert_eq!(fk, 1);
}

#[test]
fn null_showcase_positions_are_filled_per_sibling_group() {
    let mut conn = open_memory();
    conn.execute_batch(
        "CREATE TABLE showcases (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               display_order INTEGER
             );
             CREATE TABLE categories (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             CREATE TABLE showcase_nodes (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               showcase_id INTEGER NOT NULL,
               parent_node_id INTEGER,
               node_type TEXT NOT NULL CHECK (node_type IN ('category','grouping','note')),
               category_id INTEGER,
               name TEXT,
               note_id INTEGER,
               cover_note_id INTEGER,
               position INTEGER,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             INSERT INTO showcases (id, name) VALUES (1, 'S');
             INSERT INTO showcase_nodes (id, showcase_id, node_type, position)
               VALUES (1, 1, 'grouping', NULL), (2, 1, 'grouping', 4), (3, 1, 'grouping', NULL);",
    )
    .expect("legacy tree");

    initialize_schema(&mut conn).expect("migrates");

    let rows: Vec<(i64, Option<i64>)> = query_all(
        &conn,
        "SELECT id, position FROM showcase_nodes ORDER BY id",
        |row| Ok((row.get(0)?, row.get(1)?)),
    )
    .expect("positions");
    assert_eq!(rows, vec![(1, Some(5)), (2, Some(4)), (3, Some(6))]);
}

#[test]
fn next_default_name_steps_past_taken_suffixes() {
    let conn = open_memory();
    conn.execute_batch(
            "CREATE TABLE collections (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               name TEXT NOT NULL,
               display_order INTEGER,
               created_at TEXT DEFAULT (datetime('now')),
               updated_at TEXT DEFAULT (datetime('now'))
             );
             INSERT INTO collections (name) VALUES ('Collection'), ('Collection 2'), ('Collection 4');
             CREATE TABLE banknotes (id INTEGER PRIMARY KEY, collection_id INTEGER);",
        )
        .expect("seed");
    assert_eq!(
        next_default_collection_name(&conn).expect("name"),
        "Collection 3"
    );
}

#[test]
fn direct_collection_writes_cover_their_refusals() {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("banknotes.db");
    let pool = open_pool(&db_path).expect("pool");
    let mut conn = pool.get().expect("conn");

    let created = create_collection(&mut conn, "One").expect("create");
    assert_eq!(created.name, "One");
    assert!(create_collection(&mut conn, "one").is_err());
    assert_eq!(
        rename_collection(&mut conn, created.id, "   ")
            .unwrap_err()
            .user_message(),
        "Collection name is required."
    );
    assert_eq!(
        rename_collection(&mut conn, 999, "Missing")
            .unwrap_err()
            .user_message(),
        "Collection not found."
    );
    assert_eq!(
        delete_collection(&mut conn, &dir.path().join("images"), 999)
            .unwrap_err()
            .user_message(),
        "Collection not found."
    );

    let other = create_collection(&mut conn, "Two").expect("create");
    assert_eq!(
        reorder_collections(&mut conn, &[created.id, created.id])
            .unwrap_err()
            .user_message(),
        "Reorder request must include every collection exactly once."
    );
    assert_eq!(
        reorder_collections(&mut conn, &[created.id, 999])
            .unwrap_err()
            .user_message(),
        "Reorder request must include every collection exactly once."
    );
    assert_eq!(
        get_first_collection_id(&mut conn).expect("first"),
        Some(created.id)
    );
    assert!(collection_exists(&mut conn, other.id).expect("exists"));
}

#[test]
fn deleting_a_collection_removes_its_note_image_directories() {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("banknotes.db");
    let pool = open_pool(&db_path).expect("pool");
    let mut conn = pool.get().expect("conn");
    let collection = create_collection(&mut conn, "Photos").expect("create");
    conn.execute(
        "INSERT INTO banknotes (collection_id, denomination) VALUES (?1, 'x')",
        params![collection.id],
    )
    .expect("note");
    let note_id = conn.last_insert_rowid();
    let note_dir = dir
        .path()
        .join("images")
        .join("notes")
        .join(note_id.to_string());
    std::fs::create_dir_all(&note_dir).expect("note dir");
    std::fs::write(note_dir.join("front.webp"), b"x").expect("image");

    delete_collection(
        &mut conn,
        &dir.path().join("images").join("notes"),
        collection.id,
    )
    .expect("delete");
    assert!(!note_dir.exists());
}

#[test]
fn open_pool_creates_the_image_directories() {
    let dir = tempfile::tempdir().expect("tempdir");
    let db_path = dir.path().join("nested").join("banknotes.db");
    let pool = open_pool(&db_path).expect("pool");
    drop(pool);
    assert!(db_path.exists());
    assert!(dir.path().join("nested").join("images").is_dir());
    assert!(dir
        .path()
        .join("nested")
        .join("images")
        .join("notes")
        .is_dir());
}
