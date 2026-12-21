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
