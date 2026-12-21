use super::*;

#[test]
fn build_export_zip_marks_an_absent_images_dir_and_walks_present_ones() {
    let dir = tempfile::tempdir().expect("tempdir");
    let snapshot = dir.path().join("banknotes.db");
    std::fs::write(&snapshot, b"db").expect("snapshot");

    fn names(bytes: Vec<u8>) -> Vec<String> {
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(bytes)).expect("zip archive");
        (0..archive.len())
            .map(|index| {
                archive
                    .by_index(index)
                    .expect("entry")
                    .name()
                    .expect("name")
                    .into_owned()
            })
            .collect()
    }

    let bytes = build_export_zip(&snapshot, &dir.path().join("no-images")).expect("zip");
    assert!(names(bytes).iter().any(|name| name == "images/.keep"));

    let images = dir.path().join("images");
    std::fs::create_dir_all(images.join("notes").join("1")).expect("images");
    std::fs::write(images.join("notes").join("1").join("x.jpg"), b"x").expect("image");
    std::fs::create_dir_all(images.join("empty")).expect("empty dir");
    let bytes = build_export_zip(&snapshot, &images).expect("zip");
    assert!(names(bytes)
        .iter()
        .any(|name| name == "images/notes/1/x.jpg"));
}
