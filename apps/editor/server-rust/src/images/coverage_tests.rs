use super::*;

#[test]
fn resolver_and_normalizers_cover_their_edges() {
    let dir = tempfile::tempdir().expect("tempdir");
    assert!(resolve_local_path(dir.path(), "/api/images/").is_none());
    assert!(resolve_local_path(dir.path(), "/api/images/../x").is_none());
    assert_eq!(
        resolve_local_path(dir.path(), "/api/images/./notes//1/x.jpg"),
        Some(dir.path().join("notes").join("1").join("x.jpg"))
    );

    assert_eq!(normalize_image_origin(Some("SCRAPED"), ""), "scraped");
    assert_eq!(
        normalize_image_origin(None, "/api/images/scraped/x.jpg"),
        "scraped"
    );
    assert_eq!(
        normalize_image_origin(Some("other"), "/api/images/notes/1/x.jpg"),
        "uploaded"
    );
    assert_eq!(
        normalize_image_origin(Some(""), "/elsewhere/x.jpg"),
        "uploaded"
    );

    for bad in [
        serde_json::json!({"type": "", "variant": "full", "localPath": "x"}),
        serde_json::json!({"type": "side", "variant": "full", "localPath": "x"}),
        serde_json::json!({"type": "front", "variant": "side", "localPath": "x"}),
        serde_json::json!({"type": "front", "variant": "full", "localPath": ""}),
    ] {
        assert!(normalize_image_record(&bad).is_none(), "{bad}");
    }

    let map = image_map_from_list(&serde_json::json!([
        {"type": "front", "variant": "full", "localPath": "/api/images/notes/1/f.jpg"}
    ]));
    assert!(map.contains_key("front:full"));
    assert!(list_slot_files(&dir.path().join("missing"), "front", "full").is_empty());
}

#[test]
fn slot_writes_accept_a_bare_extension() {
    let dir = tempfile::tempdir().expect("tempdir");
    let record = write_slot_buffer(
        dir.path(),
        4,
        "front",
        "full",
        b"raw",
        "png",
        "uploaded",
        None,
    )
    .expect("written");
    assert_eq!(record.local_path, "/api/images/notes/4/front-full.png");
    assert!(dir
        .path()
        .join("notes")
        .join("4")
        .join("front-full.png")
        .is_file());
}

#[test]
fn orientation_helpers_tolerate_garbage() {
    assert_eq!(
        image_orientation(b"not an image"),
        image::metadata::Orientation::NoTransforms
    );
    assert!(decode_oriented(b"not an image").is_err());
}

#[test]
fn resize_and_path_helpers_cover_their_guards() {
    assert_eq!(
        resize_to_webp(b"anything", 0, 80.0).unwrap_err(),
        "preview width must be positive"
    );
    assert_eq!(
        migrated_local_path("/api/images/notes/1/x"),
        "/api/images/notes/1/x.jpg"
    );
    assert_eq!(migrated_local_path("/elsewhere/x"), "/elsewhere/x");
    assert_eq!(
        migrated_local_path_with_extension("/api/images/notes/1/x", ".webp"),
        "/api/images/notes/1/x.webp"
    );
}

#[test]
fn file_cleanup_ignores_unmanaged_missing_and_empties_directories() {
    let dir = tempfile::tempdir().expect("tempdir");
    remove_file_if_managed(dir.path(), None);
    remove_file_if_managed(dir.path(), Some("/elsewhere/x.jpg"));
    remove_file_if_managed(dir.path(), Some("/api/images/notes/1/missing.jpg"));

    let managed = dir.path().join("notes").join("1").join("gone.jpg");
    std::fs::create_dir_all(managed.parent().expect("parent")).expect("dirs");
    std::fs::write(&managed, b"x").expect("file");
    remove_file_if_managed(dir.path(), Some("/api/images/notes/1/gone.jpg"));
    assert!(!managed.exists());

    remove_stale_managed_files(dir.path(), 9, &serde_json::json!([]));
    let note_dir = dir.path().join("notes").join("9");
    std::fs::create_dir_all(&note_dir).expect("dirs");
    std::fs::write(note_dir.join("stale.jpg"), b"x").expect("file");
    remove_stale_managed_files(dir.path(), 9, &serde_json::json!([]));
    assert!(!note_dir.exists());
}
