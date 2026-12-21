use super::*;

fn png(width: u32, height: u32) -> Vec<u8> {
    let pixels = image::RgbImage::from_pixel(width, height, image::Rgb([10, 20, 30]));
    let mut out = Vec::new();
    image::DynamicImage::ImageRgb8(pixels)
        .write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Png)
        .expect("png encodes");
    out
}

#[test]
fn form_and_body_views_keep_tags_and_skip_unusable_values() {
    let mut fields = HashMap::new();
    fields.insert("tags".to_owned(), vec!["a".to_owned(), "b".to_owned()]);
    fields.insert(
        "name".to_owned(),
        vec!["first".to_owned(), "last".to_owned()],
    );
    let value = form_to_value(&fields);
    assert_eq!(value["tags"], serde_json::json!(["a", "b"]));
    assert_eq!(value["name"], serde_json::json!("last"));

    let body = serde_json::json!({
        "text": "x",
        "flag": true,
        "count": 3,
        "tags": ["a", 1, null],
        "object": {"a": 1},
        "null": null
    });
    let fields = body_fields(&body);
    assert_eq!(fields.get("text"), Some(&vec!["x".to_owned()]));
    assert_eq!(fields.get("flag"), Some(&vec!["true".to_owned()]));
    assert_eq!(fields.get("count"), Some(&vec!["3".to_owned()]));
    assert_eq!(
        fields.get("tags"),
        Some(&vec!["a".to_owned(), "1".to_owned(), String::new()])
    );
    assert!(!fields.contains_key("object"));
    assert!(!fields.contains_key("null"));
    assert!(body_fields(&serde_json::json!([])).is_empty());
}

#[tokio::test]
async fn download_url_rejects_unusable_urls_before_any_request() {
    let dir = tempfile::tempdir().expect("tempdir");
    let client = reqwest::Client::new();
    let error = download_image_url(&client, dir.path(), 1, "front", "full", "ftp://x/y")
        .await
        .expect_err("scheme");
    assert_eq!(error, "Only HTTP(S) image URLs are accepted.");

    let error = download_image_url(&client, dir.path(), 1, "front", "full", "not a url")
        .await
        .expect_err("parse");
    assert_eq!(error, "Invalid image URL.");
}

#[tokio::test]
async fn thumbnail_generation_handles_upload_existing_missing_and_invalid_sources() {
    let dir = tempfile::tempdir().expect("tempdir");
    let generated = generate_thumbnail_record(
        dir.path().to_path_buf(),
        3,
        "front",
        Some(UploadedFile {
            bytes: png(40, 40),
            mime: "image/png".to_owned(),
            filename: "front.png".to_owned(),
        }),
        None,
    )
    .await
    .expect("generates")
    .expect("record");
    assert_eq!(generated.variant, "thumbnail");

    assert!(
        generate_thumbnail_record(dir.path().to_path_buf(), 3, "front", None, None,)
            .await
            .expect("no source")
            .is_none()
    );

    assert!(generate_thumbnail_record(
        dir.path().to_path_buf(),
        3,
        "front",
        None,
        Some("/not-managed/x.jpg".to_owned()),
    )
    .await
    .expect("bad path")
    .is_none());

    let missing = dir.path().join("missing.jpg");
    assert!(generate_thumbnail_record(
        dir.path().to_path_buf(),
        3,
        "front",
        None,
        Some(missing.to_string_lossy().into_owned()),
    )
    .await
    .expect("missing file")
    .is_none());

    let existing = dir.path().join("notes").join("3").join("back-full.png");
    std::fs::create_dir_all(existing.parent().expect("parent")).expect("dirs");
    std::fs::write(&existing, png(20, 20)).expect("write");
    let record = generate_thumbnail_record(
        dir.path().to_path_buf(),
        3,
        "back",
        None,
        Some("/api/images/notes/3/back-full.png".to_owned()),
    )
    .await
    .expect("existing source")
    .expect("record");
    assert_eq!(record.variant, "thumbnail");

    let error = generate_thumbnail_record(
        dir.path().to_path_buf(),
        3,
        "front",
        Some(UploadedFile {
            bytes: b"not an image".to_vec(),
            mime: "image/png".to_owned(),
            filename: "x.png".to_owned(),
        }),
        None,
    )
    .await
    .expect_err("invalid image");
    assert!(!error.is_empty());
}

#[tokio::test]
async fn pipeline_rejects_oversize_uploads_and_skips_thumbnail_without_a_source() {
    let dir = tempfile::tempdir().expect("tempdir");
    let client = reqwest::Client::new();
    let mut files = HashMap::new();
    files.insert(
        "image_front_full".to_owned(),
        UploadedFile {
            bytes: vec![0; MAX_IMAGE_BYTES + 1],
            mime: "image/png".to_owned(),
            filename: "front.png".to_owned(),
        },
    );
    let error = build_next_images(&client, dir.path(), 1, &[], &HashMap::new(), &files)
        .await
        .expect_err("too large");
    assert_eq!(error, "File too large.");

    let mut fields = HashMap::new();
    fields.insert(
        "generate_image_front_thumbnail_from_full".to_owned(),
        vec!["true".to_owned()],
    );
    let images = build_next_images(&client, dir.path(), 1, &[], &fields, &HashMap::new())
        .await
        .expect("no source means no thumbnail");
    assert!(images.is_empty());
}

#[tokio::test]
async fn url_downloads_report_validation_failures() {
    let dir = tempfile::tempdir().expect("tempdir");
    let client = reqwest::Client::new();
    let mut fields = HashMap::new();
    fields.insert(
        "image_back_full_url".to_owned(),
        vec!["ftp://x/y".to_owned()],
    );
    let error = build_next_images(&client, dir.path(), 1, &[], &fields, &HashMap::new())
        .await
        .expect_err("scheme");
    assert_eq!(error, "Only HTTP(S) image URLs are accepted.");
}

#[tokio::test]
async fn thumbnail_generation_reports_a_missing_managed_file() {
    let dir = tempfile::tempdir().expect("tempdir");
    assert!(generate_thumbnail_record(
        dir.path().to_path_buf(),
        3,
        "front",
        None,
        Some("/api/images/notes/3/missing.png".to_owned()),
    )
    .await
    .expect("missing managed file")
    .is_none());
}

#[tokio::test]
async fn storage_failures_are_reported_for_uploads_and_thumbnails() {
    let dir = tempfile::tempdir().expect("tempdir");
    let blocked = dir.path().join("not-a-dir");
    std::fs::write(&blocked, b"x").expect("blocking file");
    let upload = UploadedFile {
        bytes: png(10, 10),
        mime: "image/png".to_owned(),
        filename: "front.png".to_owned(),
    };
    let mut files = HashMap::new();
    files.insert("image_front_full".to_owned(), upload.clone());
    let error = build_next_images(
        &reqwest::Client::new(),
        &blocked,
        1,
        &[],
        &HashMap::new(),
        &files,
    )
    .await
    .expect_err("cannot store the upload");
    assert!(!error.is_empty());

    let error = generate_thumbnail_record(blocked, 1, "front", Some(upload), None)
        .await
        .expect_err("cannot store the thumbnail");
    assert!(!error.is_empty());
}

#[tokio::test]
async fn uploads_and_delete_flags_follow_precedence() {
    let dir = tempfile::tempdir().expect("tempdir");
    let client = reqwest::Client::new();
    let images_dir = dir.path().join("images");
    let bytes = png(50, 40);
    let upload = UploadedFile {
        bytes: bytes.clone(),
        mime: "image/png".to_owned(),
        filename: "front.png".to_owned(),
    };
    let mut files = HashMap::new();
    files.insert("image_front_full".to_owned(), upload);
    let mut fields = HashMap::new();
    fields.insert(
        "generate_image_front_thumbnail_from_full".to_owned(),
        vec!["true".to_owned()],
    );
    fields.insert(
        "delete_image_back_thumbnail".to_owned(),
        vec!["true".to_owned()],
    );

    let images = build_next_images(&client, &images_dir, 2, &[], &fields, &files)
        .await
        .expect("pipeline");
    let slots: Vec<(&str, &str)> = images
        .iter()
        .map(|image| (image.image_type.as_str(), image.variant.as_str()))
        .collect();
    assert!(slots.contains(&("front", "full")));
    assert!(slots.contains(&("front", "thumbnail")));
    assert!(!slots.contains(&("back", "thumbnail")));
}
