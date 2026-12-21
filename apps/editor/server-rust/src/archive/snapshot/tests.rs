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
    let ids: Vec<i64> = query_ids(&conn, "SELECT id FROM collections ORDER BY id").expect("ids");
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
