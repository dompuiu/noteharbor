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

    merge_archive_into_live(&mut live, &live_images, archive_dir.path(), "merge").expect("merge");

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
