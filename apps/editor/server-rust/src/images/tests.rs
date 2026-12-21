use super::*;
use serde_json::json;

/// Builds a JPEG of deterministic noisy pixels.
fn noisy_jpeg(width: u32, height: u32, quality: u8) -> Vec<u8> {
    let mut pixels = image::RgbImage::new(width, height);
    let mut state: u64 = 0x9E3779B97F4A7C15;
    for pixel in pixels.pixels_mut() {
        state ^= state << 13;
        state ^= state >> 7;
        state ^= state << 17;
        *pixel = image::Rgb([
            (state >> 56) as u8,
            (state >> 48) as u8,
            (state >> 40) as u8,
        ]);
    }
    let mut source = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut source, quality)
        .encode_image(&image::DynamicImage::ImageRgb8(pixels))
        .expect("source encodes");
    source
}

#[test]
fn full_and_thumbnail_slots_are_defined() {
    assert_eq!(IMAGE_VARIANTS, &["full", "thumbnail"]);
    let mut fields: Vec<_> = IMAGE_SLOTS.iter().map(|slot| slot.field).collect();
    fields.sort_unstable();
    assert_eq!(
        fields,
        vec![
            "image_back_full",
            "image_back_thumbnail",
            "image_front_full",
            "image_front_thumbnail"
        ]
    );
}

#[test]
fn normalize_images_keeps_thumbnail_records_in_slot_order() {
    let normalized = normalize_images(&json!([
        { "type": "back", "variant": "thumbnail", "localPath": "/api/images/notes/1/back-thumbnail.jpg", "origin": "generated" },
        { "type": "front", "variant": "full", "localPath": "/api/images/notes/1/front-full.jpg", "origin": "scraped" },
        { "type": "front", "variant": "thumbnail", "localPath": "/api/images/notes/1/front-thumbnail.jpg", "origin": "scraped" },
        { "type": "back", "variant": "full", "localPath": "/api/images/notes/1/back-full.jpg", "origin": "uploaded" },
    ]));
    let keys: Vec<_> = normalized
        .iter()
        .map(|image| image_slot_key(&image.image_type, &image.variant))
        .collect();
    assert_eq!(
        keys,
        vec![
            "front:full",
            "front:thumbnail",
            "back:full",
            "back:thumbnail"
        ]
    );
}

#[test]
fn normalize_images_drops_malformed_records() {
    let normalized = normalize_images(&json!([
        { "type": "front", "variant": "full", "localPath": null },
        { "variant": "full", "localPath": "/api/images/notes/1/front-full.jpg" },
        { "type": "front", "variant": "preview", "localPath": "/api/images/notes/1/front-preview.jpg" },
    ]));
    assert!(normalized.is_empty());
}

#[test]
fn normalize_images_later_slot_entries_win() {
    let normalized = normalize_images(&json!([
        { "type": "front", "variant": "full", "localPath": "/api/images/notes/1/front-full.jpg", "origin": "scraped" },
        { "type": "front", "variant": "full", "localPath": "/api/images/notes/1/front-full.jpg", "origin": "uploaded" },
    ]));
    assert_eq!(normalized.len(), 1);
    assert_eq!(normalized[0].origin, "uploaded");
}

#[test]
fn extension_mapping_matches_node() {
    assert_eq!(get_extension_for_mime_type("image/png", "a.jpg"), ".png");
    assert_eq!(get_extension_for_mime_type("image/webp", "a.jpg"), ".webp");
    assert_eq!(get_extension_for_mime_type("image/gif", "a.jpg"), ".gif");
    assert_eq!(get_extension_for_mime_type("image/jpeg", "a.png"), ".jpg");
    assert_eq!(
        get_extension_for_mime_type("image/bmp", "photo.PNG"),
        ".png"
    );
    assert_eq!(get_extension_for_mime_type("image/bmp", "photo"), ".jpg");
}

#[test]
fn local_path_round_trips_through_resolver() {
    let images_dir = Path::new("/data/images");
    let local = build_local_path(7, "front", "full", ".jpg");
    assert_eq!(local, "/api/images/notes/7/front-full.jpg");
    assert_eq!(
        resolve_local_path(images_dir, &local),
        Some(PathBuf::from("/data/images/notes/7/front-full.jpg"))
    );
    assert_eq!(resolve_local_path(images_dir, "https://x/y.jpg"), None);
    assert_eq!(
        resolve_local_path(images_dir, "/api/images/notes/../evil"),
        None
    );
}

#[test]
fn boolean_flags_share_the_server_truthy_set() {
    for truthy in ["1", "true", "yes", "on", " True "] {
        assert!(parse_boolean_flag(Some(truthy)), "{truthy}");
    }
    assert!(!parse_boolean_flag(None));
    assert!(!parse_boolean_flag(Some("0")));
}

#[test]
fn thumbnail_generation_downscales_wide_images() {
    let wide = image::RgbImage::from_pixel(1200, 800, image::Rgb([200, 100, 50]));
    let mut input = Vec::new();
    image::DynamicImage::ImageRgb8(wide)
        .write_to(
            &mut std::io::Cursor::new(&mut input),
            image::ImageFormat::Jpeg,
        )
        .expect("encode");
    let thumb = generate_thumbnail_buffer(&input).expect("thumbnail");
    let decoded = image::load_from_memory(&thumb).expect("decode thumbnail");
    assert!(decoded.width() <= THUMBNAIL_MAX_WIDTH);
    assert!(thumb.len() < input.len());
}

#[test]
fn thumbnail_generation_leaves_small_images_alone() {
    let small = image::RgbImage::from_pixel(100, 80, image::Rgb([10, 20, 30]));
    let mut input = Vec::new();
    image::DynamicImage::ImageRgb8(small)
        .write_to(
            &mut std::io::Cursor::new(&mut input),
            image::ImageFormat::Jpeg,
        )
        .expect("encode");
    let thumb = generate_thumbnail_buffer(&input).expect("thumbnail");
    assert_eq!(thumb, input);
}

#[test]
fn transcode_to_jpeg_shrinks_a_high_quality_photo() {
    // Noisy pixels defeat DCT compression at high quality, so the q85
    // re-encode must come out smaller than the q100 source.
    let source = noisy_jpeg(320, 240, 100);
    let transcoded = transcode_to_jpeg(&source, 85).expect("transcodes");
    assert!(
        transcoded.len() < source.len(),
        "{} vs {}",
        transcoded.len(),
        source.len()
    );
    let decoded = image::load_from_memory(&transcoded).expect("decodes");
    assert_eq!((decoded.width(), decoded.height()), (320, 240));
}

#[test]
fn transcode_to_jpeg_passes_gif_through() {
    let frame = image::RgbaImage::from_pixel(16, 16, image::Rgba([1, 2, 3, 255]));
    let mut gif = Vec::new();
    {
        let mut encoder = image::codecs::gif::GifEncoder::new(&mut gif);
        encoder
            .encode(&frame, 16, 16, image::ExtendedColorType::Rgba8)
            .expect("gif encodes");
    }
    assert_eq!(transcode_to_jpeg(&gif, 85), None);
    assert_eq!(transcode_to_jpeg(b"not an image", 85), None);
}

#[test]
fn transcode_to_jpeg_flattens_alpha_onto_white() {
    let mut rgba = image::RgbaImage::from_pixel(64, 64, image::Rgba([200, 0, 0, 255]));
    for x in 0..16 {
        for y in 0..16 {
            rgba.put_pixel(x, y, image::Rgba([0, 0, 0, 0]));
        }
    }
    let mut source = Vec::new();
    image::DynamicImage::ImageRgba8(rgba)
        .write_to(
            &mut std::io::Cursor::new(&mut source),
            image::ImageFormat::Png,
        )
        .expect("png encodes");
    let transcoded = transcode_to_jpeg(&source, 90).expect("transcodes");
    let decoded = image::load_from_memory(&transcoded)
        .expect("decodes")
        .to_rgb8();
    // Fully transparent pixel lands on white (JPEG lossy: allow rounding).
    for channel in decoded.get_pixel(0, 0).0 {
        assert!(channel > 240, "{channel}");
    }
    // Opaque red pixel survives approximately.
    let red = decoded.get_pixel(32, 32).0;
    assert!(red[0] > 150 && red[1] < 100 && red[2] < 100, "{red:?}");
}

#[test]
fn store_ingest_buffer_transcodes_uploads_to_webp() {
    let dir = tempfile::tempdir().expect("tempdir");
    let images_dir = dir.path();
    let mut source = Vec::new();
    let pixels = image::RgbImage::from_pixel(320, 240, image::Rgb([180, 40, 60]));
    image::DynamicImage::ImageRgb8(pixels)
        .write_to(
            &mut std::io::Cursor::new(&mut source),
            image::ImageFormat::Png,
        )
        .expect("png encodes");
    let record = store_ingest_buffer(
        images_dir, 9, "front", "full", &source, ".png", "uploaded", None,
    )
    .expect("stores");
    assert_eq!(record.local_path, "/api/images/notes/9/front-full.webp");
    assert_eq!(record.origin, "uploaded");
    let stored = std::fs::read(images_dir.join("notes").join("9").join("front-full.webp"))
        .expect("webp file written");
    let decoded = image::load_from_memory(&stored).expect("webp decodes");
    assert_eq!((decoded.width(), decoded.height()), (320, 240));
}

#[test]
fn store_ingest_buffer_keeps_gifs_verbatim() {
    let dir = tempfile::tempdir().expect("tempdir");
    let frame = image::RgbaImage::from_pixel(8, 8, image::Rgba([1, 2, 3, 255]));
    let mut gif = Vec::new();
    image::codecs::gif::GifEncoder::new(&mut gif)
        .encode(&frame, 8, 8, image::ExtendedColorType::Rgba8)
        .expect("gif encodes");
    let record = store_ingest_buffer(
        dir.path(),
        9,
        "back",
        "full",
        &gif,
        ".gif",
        "uploaded",
        None,
    )
    .expect("stores");
    assert_eq!(record.local_path, "/api/images/notes/9/back-full.gif");
    assert!(dir
        .path()
        .join("notes")
        .join("9")
        .join("back-full.gif")
        .is_file());
}

#[test]
fn migrated_local_path_only_rewrites_managed_non_gif_paths() {
    assert_eq!(
        migrated_local_path("/api/images/notes/7/front-full.png"),
        "/api/images/notes/7/front-full.jpg"
    );
    assert_eq!(
        migrated_local_path("/api/images/notes/7/front-full.JPG"),
        "/api/images/notes/7/front-full.jpg"
    );
    assert_eq!(
        migrated_local_path("/api/images/notes/7/front-full.gif"),
        "/api/images/notes/7/front-full.gif"
    );
    assert_eq!(
        migrated_local_path("https://example.com/a.png"),
        "https://example.com/a.png"
    );
    assert_eq!(
        migrated_local_path_with_extension("/api/images/notes/7/front-full.jpg", ".webp"),
        "/api/images/notes/7/front-full.webp"
    );
    assert_eq!(
        migrated_local_path_with_extension("/api/images/notes/7/x.gif", ".webp"),
        "/api/images/notes/7/x.gif"
    );
}

#[test]
fn resize_to_webp_downscales_a_wide_photo() {
    let wide = image::RgbImage::from_pixel(1200, 800, image::Rgb([200, 100, 50]));
    let mut input = Vec::new();
    image::DynamicImage::ImageRgb8(wide)
        .write_to(
            &mut std::io::Cursor::new(&mut input),
            image::ImageFormat::Jpeg,
        )
        .expect("encode");

    let preview = resize_to_webp(&input, 500, PREVIEW_WEBP_QUALITY).expect("preview");
    let decoded = webp::Decoder::new(&preview).decode().expect("webp decodes");

    assert_eq!(decoded.width(), 500);
    assert!(decoded.height() <= 334, "{}", decoded.height());
    assert!(preview.len() < input.len());
}

#[test]
fn resize_to_webp_leaves_narrow_sources_to_the_caller() {
    let small = image::RgbImage::from_pixel(320, 240, image::Rgb([10, 20, 30]));
    let mut input = Vec::new();
    image::DynamicImage::ImageRgb8(small)
        .write_to(
            &mut std::io::Cursor::new(&mut input),
            image::ImageFormat::Jpeg,
        )
        .expect("encode");

    assert!(resize_to_webp(&input, 500, PREVIEW_WEBP_QUALITY).is_err());
}

#[test]
fn resize_to_webp_keeps_gifs_verbatim() {
    let frame = image::RgbaImage::from_pixel(800, 400, image::Rgba([1, 2, 3, 255]));
    let mut gif = Vec::new();
    image::codecs::gif::GifEncoder::new(&mut gif)
        .encode(&frame, 800, 400, image::ExtendedColorType::Rgba8)
        .expect("gif encodes");

    assert!(resize_to_webp(&gif, 500, PREVIEW_WEBP_QUALITY).is_err());
}

#[test]
fn resize_to_webp_applies_exif_orientation_before_scaling() {
    // Stored 1200x800 with orientation 6 displays as 800x1200: the
    // preview must be 500 wide and 750 tall, not scaled by stored width.
    let source = jpeg_with_exif_orientation(1200, 800, 6);
    let preview = resize_to_webp(&source, 500, PREVIEW_WEBP_QUALITY).expect("preview");
    let decoded = webp::Decoder::new(&preview).decode().expect("webp decodes");

    assert_eq!(decoded.width(), 500);
    assert_eq!(decoded.height(), 750);
}

#[test]
fn transcode_to_webp_round_trips_dimensions_and_skips_gif() {
    let source = noisy_jpeg(160, 120, 95);
    let transcoded = transcode_to_webp(&source, 80.0).expect("transcodes");
    assert!(!transcoded.is_empty());
    let roundtrip = webp::Decoder::new(&transcoded)
        .decode()
        .expect("webp decodes");
    assert_eq!((roundtrip.width(), roundtrip.height()), (160, 120));

    let frame = image::RgbaImage::from_pixel(8, 8, image::Rgba([1, 2, 3, 255]));
    let mut gif = Vec::new();
    image::codecs::gif::GifEncoder::new(&mut gif)
        .encode(&frame, 8, 8, image::ExtendedColorType::Rgba8)
        .expect("gif encodes");
    assert_eq!(transcode_to_webp(&gif, 80.0), None);
}

/// Builds a JPEG whose stored pixels are `width`×`height` with a red
/// left half / blue right half, tagged with the given EXIF orientation.
/// Browsers display it rotated per the tag; naive decoders return the
/// stored (unrotated) pixels.
fn jpeg_with_exif_orientation(width: u32, height: u32, orientation: u8) -> Vec<u8> {
    let mut pixels = image::RgbImage::new(width, height);
    for (x, _y, pixel) in pixels.enumerate_pixels_mut() {
        *pixel = if x < width / 2 {
            image::Rgb([230, 30, 30])
        } else {
            image::Rgb([30, 30, 230])
        };
    }
    let mut jpeg = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut jpeg, 95)
        .encode_image(&image::DynamicImage::ImageRgb8(pixels))
        .expect("source encodes");
    assert_eq!(&jpeg[0..2], &[0xFF, 0xD8]);

    // Minimal APP1 `Exif\0\0` + little-endian TIFF with a single
    // IFD0 entry (tag 0x0112, SHORT, count 1).
    let mut payload = b"Exif\0\0".to_vec();
    payload.extend_from_slice(b"II\x2a\x00\x08\x00\x00\x00");
    payload.extend_from_slice(&[0x01, 0x00]);
    payload.extend_from_slice(&[0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00]);
    payload.extend_from_slice(&[orientation, 0x00, 0x00, 0x00]);
    payload.extend_from_slice(&[0x00, 0x00, 0x00, 0x00]);
    let mut app1 = vec![0xFF, 0xE1];
    app1.extend_from_slice(&((payload.len() + 2) as u16).to_be_bytes());
    app1.extend_from_slice(&payload);

    [jpeg[..2].to_vec(), app1, jpeg[2..].to_vec()].concat()
}

#[test]
fn transcode_to_webp_applies_exif_orientation() {
    // Orientation 6 = rotate 90° CW for display: stored 120×80 must
    // come out 80×120 with the red half on top.
    let source = jpeg_with_exif_orientation(120, 80, 6);
    let transcoded = transcode_to_webp(&source, 80.0).expect("transcodes");
    let roundtrip = webp::Decoder::new(&transcoded)
        .decode()
        .expect("webp decodes");
    assert_eq!((roundtrip.width(), roundtrip.height()), (80, 120));
    let pixels = roundtrip.to_image().to_rgb8();
    let top = pixels.get_pixel(40, 10).0;
    let bottom = pixels.get_pixel(40, 110).0;
    assert!(top[0] > 150 && top[2] < 100, "{top:?}");
    assert!(bottom[2] > 150 && bottom[0] < 100, "{bottom:?}");

    // Orientation 1 is the no-op control.
    let plain = jpeg_with_exif_orientation(120, 80, 1);
    let transcoded = transcode_to_webp(&plain, 80.0).expect("transcodes");
    let roundtrip = webp::Decoder::new(&transcoded)
        .decode()
        .expect("webp decodes");
    assert_eq!((roundtrip.width(), roundtrip.height()), (120, 80));
}

#[test]
fn transcode_to_jpeg_applies_exif_orientation() {
    let source = jpeg_with_exif_orientation(120, 80, 6);
    let transcoded = transcode_to_jpeg(&source, 90).expect("transcodes");
    let decoded = image::load_from_memory(&transcoded).expect("decodes");
    assert_eq!((decoded.width(), decoded.height()), (80, 120));
}

#[test]
fn generate_thumbnail_buffer_applies_exif_orientation_to_small_images() {
    // 120 px wide fits the verbatim shortcut, but the EXIF tag means the
    // stored pixels are sideways: the output must be oriented (80×120),
    // not a copy of the input.
    let source = jpeg_with_exif_orientation(120, 80, 6);
    let thumb = generate_thumbnail_buffer(&source).expect("thumbnail");
    assert_ne!(thumb, source);
    let decoded = image::load_from_memory(&thumb).expect("decodes");
    assert_eq!((decoded.width(), decoded.height()), (80, 120));
}
