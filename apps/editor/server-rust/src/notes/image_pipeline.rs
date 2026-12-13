//! Image pipeline: ingestion, URL download, thumbnail generation and the
//! multipart fields the handlers pass in.

use std::collections::{HashMap, HashSet};

use axum::extract::Multipart;
use serde_json::Value;

use crate::images::{
    self, delete_flag_field_name, field_name_for_slot, generate_flag_field_name,
    get_extension_for_mime_type, image_slot_key, parse_boolean_flag, ImageRecord, IMAGE_SLOTS,
};

use super::writes::node_string;

// ---------------------------------------------------------------------------
// Image pipeline (port of the `buildNextImages` block in `routes/notes.js`)
// ---------------------------------------------------------------------------

/// Per-file and per-download cap (15 MB). The message denominators render as
/// `15 MB`, exactly like `` `${MAX / 1024 / 1024} MB` ``.
pub const MAX_IMAGE_BYTES: usize = 15 * 1024 * 1024;
const MAX_IMAGE_MB_LABEL: &str = "15 MB";

#[derive(Debug, Clone)]
pub(super) struct UploadedFile {
    bytes: Vec<u8>,
    mime: String,
    filename: String,
}

#[derive(Debug, Default)]
pub(super) struct FormInput {
    /// Text fields; repeated names (the UI appends one `tags` field per tag)
    /// keep every value in order.
    pub(super) fields: HashMap<String, Vec<String>>,
    pub(super) files: HashMap<String, UploadedFile>,
}

fn field_text(fields: &HashMap<String, Vec<String>>, name: &str) -> Option<String> {
    fields.get(name).and_then(|values| values.last()).cloned()
}

pub(super) fn form_to_value(fields: &HashMap<String, Vec<String>>) -> Value {
    let mut map = serde_json::Map::new();
    for (name, values) in fields {
        if name == "tags" {
            map.insert(
                name.clone(),
                Value::Array(
                    values
                        .iter()
                        .map(|item| Value::String(item.clone()))
                        .collect(),
                ),
            );
        } else if let Some(last) = values.last() {
            map.insert(name.clone(), Value::String(last.clone()));
        }
    }
    Value::Object(map)
}

/// Text-field view of a JSON body for the image pipeline: flags and `*_url`
/// fields read the same way in both encodings (`parseBooleanFlag` over
/// `String(value)`).
pub(super) fn body_fields(body: &Value) -> HashMap<String, Vec<String>> {
    let mut fields = HashMap::new();
    let Some(object) = body.as_object() else {
        return fields;
    };
    for (name, value) in object {
        match value {
            Value::String(text) => {
                fields.insert(name.clone(), vec![text.clone()]);
            }
            Value::Bool(flag) => {
                fields.insert(name.clone(), vec![flag.to_string()]);
            }
            Value::Number(number) => {
                fields.insert(name.clone(), vec![number.to_string()]);
            }
            Value::Array(items) if name == "tags" => {
                fields.insert(name.clone(), items.iter().map(node_string).collect());
            }
            _ => {}
        }
    }
    fields
}

pub(super) async fn read_multipart(mut multipart: Multipart) -> Result<FormInput, String> {
    let mut input = FormInput::default();
    loop {
        match multipart.next_field().await {
            Err(error) => return Err(error.to_string()),
            Ok(None) => break,
            Ok(Some(field)) => {
                let name = field.name().unwrap_or("").to_owned();
                if name.is_empty() {
                    continue;
                }
                let is_slot = IMAGE_SLOTS.iter().any(|slot| slot.field == name);
                if is_slot && field.file_name().is_some() {
                    let mime = field.content_type().map(str::to_owned).unwrap_or_default();
                    let filename = field.file_name().map(str::to_owned).unwrap_or_default();
                    match field.bytes().await {
                        Err(error) => return Err(error.to_string()),
                        Ok(bytes) => {
                            input.files.insert(
                                name,
                                UploadedFile {
                                    bytes: bytes.to_vec(),
                                    mime,
                                    filename,
                                },
                            );
                        }
                    }
                } else {
                    match field.text().await {
                        Err(error) => return Err(error.to_string()),
                        Ok(text) => input.fields.entry(name).or_default().push(text),
                    }
                }
            }
        }
    }
    Ok(input)
}

fn url_field_name(image_type: &str, variant: &str) -> String {
    format!("image_{image_type}_{variant}_url")
}

/// Pure half of `validateScrapedImageUrl` + the http→https upgrade: rejects
/// unparsable and non-HTTP(S) URLs, rewrites `http:` to `https:`.
pub fn normalize_scraped_url(raw: &str) -> Result<url::Url, String> {
    let parsed = url::Url::parse(raw).map_err(|_| "Invalid image URL.".to_owned())?;
    if parsed.scheme() != "https" && parsed.scheme() != "http" {
        return Err("Only HTTP(S) image URLs are accepted.".to_owned());
    }
    let mut normalized = parsed;
    if normalized.scheme() == "http" {
        normalized
            .set_scheme("https")
            .map_err(|_| "Invalid image URL.".to_owned())?;
    }
    Ok(normalized)
}

/// Decode + re-encode one ingested image on a blocking thread. Decoding and
/// WebP encoding a multi-megapixel photo take hundreds of milliseconds, so the
/// work must never occupy an async worker.
#[allow(clippy::too_many_arguments)]
async fn ingest_image(
    images_dir: std::path::PathBuf,
    note_id: i64,
    image_type: &'static str,
    variant: &'static str,
    bytes: Vec<u8>,
    fallback_extension: String,
    origin: &'static str,
    source_url: Option<String>,
) -> Result<ImageRecord, String> {
    tokio::task::spawn_blocking(move || {
        images::store_ingest_buffer(
            &images_dir,
            note_id,
            image_type,
            variant,
            &bytes,
            &fallback_extension,
            origin,
            source_url,
        )
    })
    .await
    .map_err(|error| format!("Image processing failed: {error}"))?
    .map_err(|error| error.to_string())
}

async fn download_image_url(
    client: &reqwest::Client,
    images_dir: &std::path::Path,
    note_id: i64,
    image_type: &'static str,
    variant: &'static str,
    image_url: &str,
) -> Result<ImageRecord, String> {
    let normalized = normalize_scraped_url(image_url)?;
    let response = client
        .get(normalized.clone())
        .send()
        .await
        .map_err(|error| error.to_string())?;
    let status = response.status();
    let content_type = response
        .headers()
        .get(axum::http::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("")
        .to_owned();
    if response
        .content_length()
        .is_some_and(|len| len > MAX_IMAGE_BYTES as u64)
    {
        return Err(format!(
            "Image exceeds maximum allowed size ({MAX_IMAGE_MB_LABEL})."
        ));
    }
    if !status.is_success() {
        return match status.canonical_reason() {
            Some(reason) => Err(format!(
                "Failed to download image: {} {reason}",
                status.as_u16()
            )),
            None => Err(format!("Failed to download image: {}", status.as_u16())),
        };
    }
    let bytes = response.bytes().await.map_err(|error| error.to_string())?;
    if bytes.len() > MAX_IMAGE_BYTES {
        return Err(format!(
            "Downloaded image exceeds maximum allowed size ({MAX_IMAGE_MB_LABEL})."
        ));
    }
    let extension = get_extension_for_mime_type(&content_type, normalized.path());
    ingest_image(
        images_dir.to_path_buf(),
        note_id,
        image_type,
        variant,
        bytes.to_vec(),
        extension,
        "scraped",
        Some(normalized.to_string()),
    )
    .await
    .map_err(|error| error.to_string())
}

/// Generate the thumbnail for one face on a blocking thread. `upload` carries
/// the full image uploaded in this request; without it the stored full file is
/// the source. `Ok(None)` means there was no source to read.
async fn generate_thumbnail_record(
    images_dir: std::path::PathBuf,
    note_id: i64,
    image_type: &'static str,
    upload: Option<UploadedFile>,
    existing_full: Option<String>,
) -> Result<Option<ImageRecord>, String> {
    // Reading the source, decoding it and encoding the thumbnail are all
    // blocking, so the whole step runs on a blocking thread.
    tokio::task::spawn_blocking(move || -> Result<Option<ImageRecord>, String> {
        let (source_bytes, mime, name) = match upload {
            Some(source) => (source.bytes, source.mime, source.filename),
            None => {
                let Some(local_path) = existing_full else {
                    return Ok(None);
                };
                let Some(path) = images::resolve_local_path(&images_dir, &local_path) else {
                    return Ok(None);
                };
                let Ok(bytes) = std::fs::read(path) else {
                    return Ok(None);
                };
                (bytes, String::new(), local_path)
            }
        };
        let generated = images::generate_thumbnail_buffer(&source_bytes)?;
        let extension = get_extension_for_mime_type(&mime, &name);
        images::store_ingest_buffer(
            &images_dir,
            note_id,
            image_type,
            "thumbnail",
            &generated,
            &extension,
            "generated",
            None,
        )
        .map(Some)
        .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| format!("Thumbnail generation failed: {error}"))?
}

/// The image slots a note ends up with, accumulated by four passes that run in
/// precedence order: deletions, then uploads, then URL downloads, then
/// generated thumbnails.
struct ImagePipeline<'a> {
    client: &'a reqwest::Client,
    images_dir: &'a std::path::Path,
    note_id: i64,
    /// Slot key -> record that will be saved, seeded from the note's current
    /// images.
    by_slot: HashMap<String, ImageRecord>,
    /// Slots whose delete flag fired; URL downloads must not refill them.
    deleted: HashSet<String>,
}

impl<'a> ImagePipeline<'a> {
    fn new(
        client: &'a reqwest::Client,
        images_dir: &'a std::path::Path,
        note_id: i64,
        existing: &[ImageRecord],
    ) -> Self {
        let by_slot = existing
            .iter()
            .map(|image| {
                (
                    image_slot_key(&image.image_type, &image.variant),
                    image.clone(),
                )
            })
            .collect();
        Self {
            client,
            images_dir,
            note_id,
            by_slot,
            deleted: HashSet::new(),
        }
    }

    /// Drop the slot's record and its managed file, so a deletion or a
    /// replacement does not leave the old image behind.
    fn remove_slot(&mut self, key: &str) {
        if let Some(stale) = self.by_slot.remove(key) {
            images::remove_file_if_managed(self.images_dir, Some(&stale.local_path));
        }
    }

    fn apply_deletions(&mut self, fields: &HashMap<String, Vec<String>>) {
        for slot in IMAGE_SLOTS {
            let flag = field_text(
                fields,
                &delete_flag_field_name(slot.image_type, slot.variant),
            );
            if !parse_boolean_flag(flag.as_deref()) {
                continue;
            }
            let key = image_slot_key(slot.image_type, slot.variant);
            self.remove_slot(&key);
            self.deleted.insert(key);
        }
    }

    async fn apply_uploads(&mut self, files: &HashMap<String, UploadedFile>) -> Result<(), String> {
        for slot in IMAGE_SLOTS {
            let Some(file) = files.get(slot.field) else {
                continue;
            };
            if !file.mime.to_lowercase().starts_with("image/") {
                continue;
            }
            if file.bytes.len() > MAX_IMAGE_BYTES {
                return Err("File too large.".to_owned());
            }
            let key = image_slot_key(slot.image_type, slot.variant);
            self.remove_slot(&key);
            let extension = get_extension_for_mime_type(&file.mime, &file.filename);
            let record = ingest_image(
                self.images_dir.to_path_buf(),
                self.note_id,
                slot.image_type,
                slot.variant,
                file.bytes.clone(),
                extension,
                "uploaded",
                None,
            )
            .await?;
            self.by_slot.insert(key, record);
        }
        Ok(())
    }

    async fn apply_url_downloads(
        &mut self,
        fields: &HashMap<String, Vec<String>>,
        files: &HashMap<String, UploadedFile>,
    ) -> Result<(), String> {
        for slot in IMAGE_SLOTS {
            let key = image_slot_key(slot.image_type, slot.variant);
            let image_url = field_text(fields, &url_field_name(slot.image_type, slot.variant))
                .map(|value| value.trim().to_owned())
                .unwrap_or_default();
            if image_url.is_empty() || files.contains_key(slot.field) || self.deleted.contains(&key)
            {
                continue;
            }
            self.remove_slot(&key);
            let downloaded = download_image_url(
                self.client,
                self.images_dir,
                self.note_id,
                slot.image_type,
                slot.variant,
                &image_url,
            )
            .await?;
            self.by_slot.insert(key, downloaded);
        }
        Ok(())
    }

    /// An explicit thumbnail upload disables generation for its face.
    async fn generate_thumbnails(
        &mut self,
        fields: &HashMap<String, Vec<String>>,
        files: &HashMap<String, UploadedFile>,
    ) -> Result<(), String> {
        for image_type in ["front", "back"] {
            if files.contains_key(field_name_for_slot(image_type, "thumbnail").as_str()) {
                continue;
            }
            let flag = field_text(fields, &generate_flag_field_name(image_type));
            if !parse_boolean_flag(flag.as_deref()) {
                continue;
            }
            let upload = files
                .get(field_name_for_slot(image_type, "full").as_str())
                .cloned();
            let existing_full = self
                .by_slot
                .get(&image_slot_key(image_type, "full"))
                .map(|full| full.local_path.clone());
            // `generate_thumbnail_record` would also return `Ok(None)` here;
            // this guard saves the blocking-thread hop.
            if upload.is_none() && existing_full.is_none() {
                continue;
            }
            let generated = generate_thumbnail_record(
                self.images_dir.to_path_buf(),
                self.note_id,
                image_type,
                upload,
                existing_full,
            )
            .await?;
            let Some(record) = generated else { continue };
            // Replace the slot record only. The writer already replaced the
            // slot file in place (a regenerate keeps the same
            // `front-thumbnail.webp` path), so deleting the old record's
            // `localPath` here would delete the file just written; the save's
            // stale-file sweep cleans up any other orphan after the write.
            self.by_slot
                .insert(image_slot_key(image_type, "thumbnail"), record);
        }
        Ok(())
    }
}

/// Full `buildNextImages` port, matching the old JS pass order. `existing` is
/// the note's current image list. A delete flag removes the stored slot, an
/// upload fills its slot afterwards, a URL download is skipped for a deleted or
/// uploaded slot, and an explicit thumbnail upload disables generation for its
/// face.
pub(super) async fn build_next_images(
    client: &reqwest::Client,
    images_dir: &std::path::Path,
    note_id: i64,
    existing: &[ImageRecord],
    fields: &HashMap<String, Vec<String>>,
    files: &HashMap<String, UploadedFile>,
) -> Result<Vec<ImageRecord>, String> {
    let mut pipeline = ImagePipeline::new(client, images_dir, note_id, existing);
    pipeline.apply_deletions(fields);
    pipeline.apply_uploads(files).await?;
    pipeline.apply_url_downloads(fields, files).await?;
    pipeline.generate_thumbnails(fields, files).await?;

    // Canonical slot order is the saved order, exactly like `normalize_images`.
    Ok(IMAGE_SLOTS
        .iter()
        .filter_map(|slot| {
            pipeline
                .by_slot
                .remove(&image_slot_key(slot.image_type, slot.variant))
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scraped_image_urls_upgrade_and_validate() {
        let upgraded = normalize_scraped_url("http://example.com/a.jpg").expect("http upgrades");
        assert_eq!(upgraded.as_str(), "https://example.com/a.jpg");
        assert!(normalize_scraped_url("https://example.com/a.jpg").is_ok());
        assert_eq!(
            normalize_scraped_url("ftp://example.com/a.jpg").unwrap_err(),
            "Only HTTP(S) image URLs are accepted."
        );
        assert_eq!(
            normalize_scraped_url("not a url").unwrap_err(),
            "Invalid image URL."
        );
    }
}
