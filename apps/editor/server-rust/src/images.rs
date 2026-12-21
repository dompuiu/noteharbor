//! Image storage helpers.
//!
//! Storage layout parity (recorded for ticket 04):
//! - Files live under `<data_dir>/images/notes/<note_id>/`
//!   (`IMAGES_DIR = DATA_DIR/images`, note subdir per note).
//! - One file per slot, named `<type>-<variant>.<ext>`
//!   (e.g. `front-full.jpg`); the extension follows the upload MIME type
//!   (png/webp/gif/jpeg, else the original filename's extension, else `.jpg`).
//! - Served at `/api/images/notes/<note_id>/<type>-<variant>.<ext>`.
//! - Slots: `front`/`back` × `full`/`thumbnail` (4 total).
//! - Thumbnails: max width 500 px, never enlarged (`withoutEnlargement`),
//!   aspect preserved. Origins: `scraped`/`uploaded`/`generated` with the
//!   same `/api/images/scraped/` + `/api/images/notes/` inference fallback.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::Value;

pub const THUMBNAIL_MAX_WIDTH: u32 = 500;

pub const IMAGE_TYPES: &[&str] = &["front", "back"];
pub const IMAGE_VARIANTS: &[&str] = &["full", "thumbnail"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ImageSlot {
    pub field: &'static str,
    pub image_type: &'static str,
    pub variant: &'static str,
}

pub const IMAGE_SLOTS: &[ImageSlot] = &[
    ImageSlot {
        field: "image_front_full",
        image_type: "front",
        variant: "full",
    },
    ImageSlot {
        field: "image_front_thumbnail",
        image_type: "front",
        variant: "thumbnail",
    },
    ImageSlot {
        field: "image_back_full",
        image_type: "back",
        variant: "full",
    },
    ImageSlot {
        field: "image_back_thumbnail",
        image_type: "back",
        variant: "thumbnail",
    },
];

pub const IMAGE_API_PREFIX: &str = "/api/images/";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ImageRecord {
    #[serde(rename = "type")]
    pub image_type: String,
    pub variant: String,
    #[serde(rename = "localPath")]
    pub local_path: String,
    #[serde(rename = "sourceUrl")]
    pub source_url: Option<String>,
    pub origin: String,
}

pub fn image_slot_key(image_type: &str, variant: &str) -> String {
    format!("{image_type}:{variant}")
}

pub fn field_name_for_slot(image_type: &str, variant: &str) -> String {
    format!("image_{image_type}_{variant}")
}

pub fn delete_flag_field_name(image_type: &str, variant: &str) -> String {
    format!("delete_image_{image_type}_{variant}")
}

pub fn generate_flag_field_name(image_type: &str) -> String {
    format!("generate_image_{image_type}_thumbnail_from_full")
}

/// Parses boolean flags (same truthy set as the server env parser).
pub fn parse_boolean_flag(value: Option<&str>) -> bool {
    matches!(
        value.unwrap_or("").trim().to_lowercase().as_str(),
        "1" | "true" | "yes" | "on"
    )
}

pub fn get_extension_for_mime_type(mime_type: &str, original_name: &str) -> String {
    match mime_type {
        "image/png" => ".png".to_owned(),
        "image/webp" => ".webp".to_owned(),
        "image/gif" => ".gif".to_owned(),
        "image/jpeg" => ".jpg".to_owned(),
        _ => {
            let ext = Path::new(original_name)
                .extension()
                .and_then(|ext| ext.to_str())
                .map(|ext| format!(".{ext}"))
                .unwrap_or_default();
            if ext.is_empty() {
                ".jpg".to_owned()
            } else {
                ext.to_lowercase()
            }
        }
    }
}

pub fn get_note_images_dir(images_dir: &Path, note_id: i64) -> PathBuf {
    images_dir.join("notes").join(note_id.to_string())
}

pub fn get_slot_basename(image_type: &str, variant: &str) -> String {
    format!("{image_type}-{variant}")
}

pub fn build_local_path(note_id: i64, image_type: &str, variant: &str, extension: &str) -> String {
    format!(
        "/api/images/notes/{note_id}/{}{extension}",
        get_slot_basename(image_type, variant)
    )
}

/// Maps a `/api/images/...` URL back to a file under `images_dir`.
/// Returns `None` for non-managed paths (external URLs, other prefixes).
pub fn resolve_local_path(images_dir: &Path, local_path: &str) -> Option<PathBuf> {
    if !local_path.starts_with(IMAGE_API_PREFIX) {
        return None;
    }
    let relative = &local_path[IMAGE_API_PREFIX.len()..];
    if relative.is_empty() {
        return None;
    }
    let mut candidate = images_dir.to_path_buf();
    for segment in relative.split('/') {
        if segment.is_empty() || segment == "." {
            continue;
        }
        if segment == ".." {
            return None;
        }
        candidate.push(segment);
    }
    Some(candidate)
}

fn normalize_image_origin(origin: Option<&str>, local_path: &str) -> String {
    let normalized = origin.unwrap_or("").trim().to_lowercase();
    if matches!(normalized.as_str(), "scraped" | "uploaded" | "generated") {
        return normalized;
    }
    if local_path.starts_with("/api/images/scraped/") {
        return "scraped".to_owned();
    }
    if local_path.starts_with("/api/images/notes/") {
        return "uploaded".to_owned();
    }
    "uploaded".to_owned()
}

pub fn normalize_image_record(image: &Value) -> Option<ImageRecord> {
    let obj = image.as_object()?;
    let image_type = obj.get("type")?.as_str()?;
    let variant = obj.get("variant")?.as_str()?;
    let local_path = obj.get("localPath")?.as_str()?;
    if image_type.is_empty() || variant.is_empty() || local_path.is_empty() {
        return None;
    }
    if !IMAGE_TYPES.contains(&image_type) || !IMAGE_VARIANTS.contains(&variant) {
        return None;
    }
    let source_url = obj
        .get("sourceUrl")
        .and_then(Value::as_str)
        .map(str::to_owned);
    let origin = normalize_image_origin(obj.get("origin").and_then(Value::as_str), local_path);
    Some(ImageRecord {
        image_type: image_type.to_owned(),
        variant: variant.to_owned(),
        local_path: local_path.to_owned(),
        source_url,
        origin,
    })
}

/// Normalizes a stored `images` array: drops malformed records, dedups by
/// slot (later entries win), and returns the survivors in canonical slot
/// order (`front:full`, `front:thumbnail`, `back:full`, `back:thumbnail`).
pub fn normalize_images(images: &Value) -> Vec<ImageRecord> {
    let list = images.as_array().cloned().unwrap_or_default();
    let mut by_slot: HashMap<String, ImageRecord> = HashMap::new();
    for image in &list {
        if let Some(normalized) = normalize_image_record(image) {
            by_slot.insert(
                image_slot_key(&normalized.image_type, &normalized.variant),
                normalized,
            );
        }
    }
    IMAGE_SLOTS
        .iter()
        .filter_map(|slot| by_slot.remove(&image_slot_key(slot.image_type, slot.variant)))
        .collect()
}

pub fn image_map_from_list(images: &Value) -> HashMap<String, ImageRecord> {
    normalize_images(images)
        .into_iter()
        .map(|image| (image_slot_key(&image.image_type, &image.variant), image))
        .collect()
}

pub fn slot_record(
    note_id: i64,
    image_type: &str,
    variant: &str,
    extension: &str,
    origin: &str,
    source_url: Option<String>,
) -> ImageRecord {
    ImageRecord {
        image_type: image_type.to_owned(),
        variant: variant.to_owned(),
        local_path: build_local_path(note_id, image_type, variant, extension),
        source_url,
        origin: origin.to_owned(),
    }
}

pub fn list_slot_files(note_images_dir: &Path, image_type: &str, variant: &str) -> Vec<PathBuf> {
    let prefix = format!("{}.", get_slot_basename(image_type, variant));
    let Ok(entries) = std::fs::read_dir(note_images_dir) else {
        return Vec::new();
    };
    entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.is_file()
                && path
                    .file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with(&prefix))
        })
        .collect()
}

pub fn delete_slot_files(images_dir: &Path, note_id: i64, image_type: &str, variant: &str) {
    for path in list_slot_files(
        &get_note_images_dir(images_dir, note_id),
        image_type,
        variant,
    ) {
        let _ = std::fs::remove_file(&path);
    }
}

pub fn ensure_note_images_dir(images_dir: &Path, note_id: i64) -> std::io::Result<PathBuf> {
    let dir = get_note_images_dir(images_dir, note_id);
    std::fs::create_dir_all(&dir)?;
    Ok(dir)
}

/// Writes one slot buffer, replacing any previous file for the slot
/// (including extension changes, e.g. `.jpg` → `.png`).
#[allow(clippy::too_many_arguments)]
pub fn write_slot_buffer(
    images_dir: &Path,
    note_id: i64,
    image_type: &str,
    variant: &str,
    buffer: &[u8],
    extension: &str,
    origin: &str,
    source_url: Option<String>,
) -> std::io::Result<ImageRecord> {
    let dir = ensure_note_images_dir(images_dir, note_id)?;
    let normalized = {
        let ext = extension.to_lowercase();
        if ext.starts_with('.') {
            ext
        } else {
            format!(".{ext}")
        }
    };
    delete_slot_files(images_dir, note_id, image_type, variant);
    let target = dir.join(format!(
        "{}{normalized}",
        get_slot_basename(image_type, variant)
    ));
    std::fs::write(&target, buffer)?;
    Ok(slot_record(
        note_id,
        image_type,
        variant,
        &normalized,
        origin,
        source_url,
    ))
}

/// Reads the container's EXIF orientation without decoding pixels.
/// Unknown/unreadable metadata means `NoTransforms`.
fn image_orientation(input: &[u8]) -> image::metadata::Orientation {
    use image::ImageDecoder;
    image::ImageReader::new(std::io::Cursor::new(input))
        .with_guessed_format()
        .map_err(|error| error.to_string())
        .and_then(|reader| reader.into_decoder().map_err(|error| error.to_string()))
        .and_then(|mut decoder| decoder.orientation().map_err(|error| error.to_string()))
        .unwrap_or(image::metadata::Orientation::NoTransforms)
}

/// Decodes `input` and applies the container's EXIF orientation, so the
/// returned pixels match what browsers display for the same file. `load_from_memory`
/// ignores the EXIF tag, which rotated TQG scrapes 90° on save: the editor
/// preview renders the remote URL (browser applies EXIF) while the stored
/// WebP was transcoded from unrotated pixels with the tag stripped.
fn decode_oriented(input: &[u8]) -> Result<image::DynamicImage, String> {
    use image::ImageDecoder;
    let reader = image::ImageReader::new(std::io::Cursor::new(input))
        .with_guessed_format()
        .map_err(|error| error.to_string())?;
    let mut decoder = reader.into_decoder().map_err(|error| error.to_string())?;
    let orientation = decoder.orientation().map_err(|error| error.to_string())?;
    let mut decoded =
        image::DynamicImage::from_decoder(decoder).map_err(|error| error.to_string())?;
    decoded.apply_orientation(orientation);
    Ok(decoded)
}

/// Downscales `input` to a max width of 500 px, preserving aspect ratio and
/// never enlarging small images (sharp `withoutEnlargement` parity). The
/// output keeps the input encoding when it is JPEG/PNG/WebP, else JPEG.
/// EXIF orientation is applied before measuring: small oriented images are
/// re-encoded (tag stripped, pixels correct) instead of copied verbatim.
pub fn generate_thumbnail_buffer(input: &[u8]) -> Result<Vec<u8>, String> {
    let format = image::guess_format(input).map_err(|error| error.to_string())?;
    let orientation = image_orientation(input);
    let decoded = decode_oriented(input)?;
    if orientation == image::metadata::Orientation::NoTransforms
        && decoded.width() <= THUMBNAIL_MAX_WIDTH
    {
        return Ok(input.to_vec());
    }
    let resized = if decoded.width() > THUMBNAIL_MAX_WIDTH {
        decoded.thumbnail(THUMBNAIL_MAX_WIDTH, u32::MAX)
    } else {
        decoded
    };
    let mut out = Vec::new();
    // The output keeps the input encoding (sharp `toBuffer()` parity);
    // anything else is encoded as JPEG quality 82.
    match format {
        image::ImageFormat::Png => {
            resized.write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Png)
        }
        image::ImageFormat::Gif => {
            resized.write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Gif)
        }
        image::ImageFormat::WebP => resized.write_to(
            &mut std::io::Cursor::new(&mut out),
            image::ImageFormat::WebP,
        ),
        _ => {
            let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 82);
            encoder
                .encode_image(&resized)
                .map_err(|error| error.to_string())?;
            Ok(())
        }
    }
    .map_err(|error| error.to_string())?;
    Ok(out)
}

/// Quality used when re-encoding full-size note images to optimized JPEG
/// (visually lossless for banknote photos, metadata stripped).
pub const MIGRATE_FULL_JPEG_QUALITY: u8 = 85;
/// Quality used when re-encoding thumbnail note images.
pub const MIGRATE_THUMB_JPEG_QUALITY: u8 = 82;

/// Re-encodes `input` to an optimized JPEG at `quality`, stripping metadata
/// (no resolution change). GIF input returns `None` so callers can copy it
/// verbatim (re-encoding would flatten animation); undecodable input also
/// returns `None` so callers can fall back to a verbatim copy and never lose
/// data.
pub fn transcode_to_jpeg(input: &[u8], quality: u8) -> Option<Vec<u8>> {
    if image::guess_format(input).ok() == Some(image::ImageFormat::Gif) {
        return None;
    }
    let decoded = decode_oriented(input).ok()?;
    let rgb = flatten_to_rgb8(&decoded);
    let mut out = Vec::new();
    let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, quality);
    encoder
        .encode_image(&image::DynamicImage::ImageRgb8(rgb))
        .ok()?;
    Some(out)
}

/// Flattens any input (including alpha) onto a white RGB8 canvas: banknote
/// photos are opaque, and JPEG has no alpha channel.
fn flatten_to_rgb8(image: &image::DynamicImage) -> image::RgbImage {
    let rgba = image.to_rgba8();
    let (width, height) = (rgba.width(), rgba.height());
    let mut out = image::RgbImage::from_pixel(width, height, image::Rgb([255, 255, 255]));
    for (x, y, pixel) in rgba.enumerate_pixels() {
        let alpha = f32::from(pixel[3]) / 255.0;
        let blend = |foreground: u8| (f32::from(foreground) * alpha + 255.0 * (1.0 - alpha)) as u8;
        out.put_pixel(
            x,
            y,
            image::Rgb([blend(pixel[0]), blend(pixel[1]), blend(pixel[2])]),
        );
    }
    out
}

/// Re-encodes `input` to lossy WebP at `quality` (0–100, clamped), stripping
/// metadata (no resolution change). GIF input returns `None` so callers can
/// copy it verbatim; undecodable input also returns `None` so callers can
/// fall back to a verbatim copy and never lose data.
pub fn transcode_to_webp(input: &[u8], quality: f32) -> Option<Vec<u8>> {
    if image::guess_format(input).ok() == Some(image::ImageFormat::Gif) {
        return None;
    }
    let decoded = decode_oriented(input).ok()?;
    let rgb = flatten_to_rgb8(&decoded);
    Some(
        webp::Encoder::from_rgb(&rgb.as_raw()[..], rgb.width(), rgb.height())
            .encode(quality.clamp(1.0, 100.0))
            .to_vec(),
    )
}

/// Quality for on-demand slide previews. The preview is a downscaled WebP
/// generated from the full scan, so a 1600px plate costs a few hundred KB
/// instead of the multi-MB original.
pub const PREVIEW_WEBP_QUALITY: f32 = 80.0;

/// Downscales `input` to `max_width` and encodes it as WebP. Returns an error
/// when the source is already narrow enough (the caller should serve the
/// original), when it is a GIF (re-encoding would flatten animation), or when
/// the bytes cannot be decoded. EXIF orientation is applied before measuring,
/// so a rotated phone photo is not scaled by its stored width.
pub fn resize_to_webp(input: &[u8], max_width: u32, quality: f32) -> Result<Vec<u8>, String> {
    if max_width == 0 {
        return Err("preview width must be positive".to_owned());
    }

    if image::guess_format(input).ok() == Some(image::ImageFormat::Gif) {
        return Err("gif stays verbatim".to_owned());
    }

    let decoded = decode_oriented(input)?;

    if decoded.width() <= max_width {
        return Err("source is not wider than the preview".to_owned());
    }

    let resized = decoded.thumbnail(max_width, u32::MAX);
    let rgb = flatten_to_rgb8(&resized);

    Ok(
        webp::Encoder::from_rgb(&rgb.as_raw()[..], rgb.width(), rgb.height())
            .encode(quality.clamp(1.0, 100.0))
            .to_vec(),
    )
}

/// Quality for full-size note images stored on ingest (visually lossless).
pub const INGEST_FULL_WEBP_QUALITY: f32 = 80.0;
/// Quality for thumbnail note images stored on ingest.
pub const INGEST_THUMB_WEBP_QUALITY: f32 = 75.0;

/// Stores one uploaded/scraped/generated image slot, transcoding to WebP
/// (GIFs and undecodable input are stored verbatim under `fallback_extension`
/// so nothing is lost). Thumbnail slots use the thumbnail quality, every
/// other variant the full quality.
#[allow(clippy::too_many_arguments)]
pub fn store_ingest_buffer(
    images_dir: &Path,
    note_id: i64,
    image_type: &str,
    variant: &str,
    bytes: &[u8],
    fallback_extension: &str,
    origin: &str,
    source_url: Option<String>,
) -> std::io::Result<ImageRecord> {
    let quality = if variant == "thumbnail" {
        INGEST_THUMB_WEBP_QUALITY
    } else {
        INGEST_FULL_WEBP_QUALITY
    };
    match transcode_to_webp(bytes, quality) {
        Some(webp) => write_slot_buffer(
            images_dir, note_id, image_type, variant, &webp, ".webp", origin, source_url,
        ),
        None => write_slot_buffer(
            images_dir,
            note_id,
            image_type,
            variant,
            bytes,
            fallback_extension,
            origin,
            source_url,
        ),
    }
}
/// Maps a managed note-image `localPath` to its migrated file name: `.gif`
/// stays `.gif` (copied verbatim), every other extension becomes `.jpg`.
/// Non-managed paths (external URLs) pass through unchanged.
pub fn migrated_local_path(local_path: &str) -> String {
    migrated_local_path_with_extension(local_path, ".jpg")
}

/// Same as [`migrated_local_path`] with an explicit target extension
/// (`".jpg"` or `".webp"`).
pub fn migrated_local_path_with_extension(local_path: &str, extension: &str) -> String {
    if !local_path.starts_with(IMAGE_API_PREFIX) {
        return local_path.to_owned();
    }
    if local_path.to_lowercase().ends_with(".gif") {
        return local_path.to_owned();
    }
    match local_path.rfind('.') {
        Some(dot) => format!("{}{extension}", &local_path[..dot]),
        None => format!("{local_path}{extension}"),
    }
}

pub fn remove_file_if_managed(images_dir: &Path, local_path: Option<&str>) {
    let Some(path) = local_path.and_then(|local| resolve_local_path(images_dir, local)) else {
        return;
    };
    if path.is_file() {
        let _ = std::fs::remove_file(&path);
    }
}

/// Deletes note-image files no longer referenced by `images` and prunes the
/// note directory when it becomes empty.
pub fn remove_stale_managed_files(images_dir: &Path, note_id: i64, images: &Value) {
    let note_images_dir = get_note_images_dir(images_dir, note_id);
    if !note_images_dir.is_dir() {
        return;
    }
    let keep: std::collections::HashSet<PathBuf> = normalize_images(images)
        .iter()
        .filter_map(|image| resolve_local_path(images_dir, &image.local_path))
        .collect();
    let Ok(entries) = std::fs::read_dir(&note_images_dir) else {
        return;
    };
    for entry in entries.filter_map(Result::ok) {
        let path = entry.path();
        if path.is_file() && !keep.contains(&path) {
            let _ = std::fs::remove_file(&path);
        }
    }
    if std::fs::read_dir(&note_images_dir).is_ok_and(|mut entries| entries.next().is_none()) {
        let _ = std::fs::remove_dir_all(&note_images_dir);
    }
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod coverage_tests;
