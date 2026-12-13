//! HTTP handlers. Route-level catch semantics: collections POST/PUT/DELETE
//! answer any database failure as 400 with the message (the route-level
//! `catch` runs before the 503 mapping), while uncaught paths propagate
//! `AppError` (503/500).

use axum::{
    extract::{multipart::Field, Multipart, Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{delete, get, post, put},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::path::{Path as FsPath, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use tokio::io::AsyncWriteExt;

use crate::{
    archive::{self},
    db::{self},
    js_number, js_string,
    ops::with_exclusive_operation,
    AppState,
};

pub(crate) fn ok(body: Value) -> Response {
    (StatusCode::OK, Json(body)).into_response()
}

pub(crate) fn created(body: Value) -> Response {
    (StatusCode::CREATED, Json(body)).into_response()
}

pub(crate) fn bad_request(message: &str) -> Response {
    (StatusCode::BAD_REQUEST, Json(json!({ "error": message }))).into_response()
}

pub(crate) fn not_found(message: &str) -> Response {
    (StatusCode::NOT_FOUND, Json(json!({ "error": message }))).into_response()
}

fn body_or_empty(body: Option<Json<Value>>) -> Value {
    body.map(|Json(value)| value).unwrap_or(Value::Null)
}

fn parse_id(raw: &str) -> Option<i64> {
    js_number(&Value::String(raw.to_owned()))
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

async fn list_collections(
    State(state): State<AppState>,
) -> Result<Response, crate::error::AppError> {
    let collections = db::with_conn(&state.pool, db::get_all_collections).await?;
    Ok(ok(json!({ "collections": collections })))
}

async fn create_collection(State(state): State<AppState>, body: Option<Json<Value>>) -> Response {
    let payload = body_or_empty(body);
    let name = payload.get("name").map(js_string).unwrap_or_default();
    match db::with_conn(&state.pool, move |conn| db::create_collection(conn, &name)).await {
        Ok(collection) => created(json!({ "collection": collection })),
        Err(crate::error::AppError::DatabaseUnavailable) => bad_request("Database unavailable."),
        Err(crate::error::AppError::Http { message, .. }) => bad_request(&message),
    }
}

#[derive(Debug, Deserialize)]
struct ReorderPayload {
    ids: Option<Value>,
}

async fn reorder_collections(
    State(state): State<AppState>,
    body: Option<Json<ReorderPayload>>,
) -> Response {
    const REQUIRED: &str = "A full ordered list of collection IDs is required.";
    let ids_value = body.and_then(|Json(payload)| payload.ids);
    let Some(array) = ids_value.as_ref().and_then(Value::as_array) else {
        return bad_request(REQUIRED);
    };

    let mut ids = Vec::with_capacity(array.len());
    for item in array {
        match js_number(item) {
            Some(id) => ids.push(id),
            // `Number(x)` is NaN: it can never join the permutation, so the
            // reorder fails exactly like Node's membership check.
            None => {
                return bad_request("Reorder request must include every collection exactly once.");
            }
        }
    }

    match db::with_conn(&state.pool, move |conn| db::reorder_collections(conn, &ids)).await {
        Ok(collections) => ok(json!({ "collections": collections })),
        Err(crate::error::AppError::DatabaseUnavailable) => bad_request("Database unavailable."),
        Err(crate::error::AppError::Http { message, .. }) => bad_request(&message),
    }
}

async fn rename_collection(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("A valid collection ID is required.");
    };
    if id <= 0 {
        return bad_request("A valid collection ID is required.");
    }

    let exists = match db::with_conn(&state.pool, move |conn| db::collection_exists(conn, id)).await
    {
        Ok(found) => found,
        Err(crate::error::AppError::DatabaseUnavailable) => {
            return bad_request("Database unavailable.")
        }
        Err(crate::error::AppError::Http { message, .. }) => return bad_request(&message),
    };
    if !exists {
        return not_found("Collection not found.");
    }

    let payload = body_or_empty(body);
    let name = payload.get("name").map(js_string).unwrap_or_default();
    if name.trim().is_empty() {
        return bad_request("Collection name is required.");
    }

    match db::with_conn(&state.pool, move |conn| {
        db::rename_collection(conn, id, &name)
    })
    .await
    {
        Ok(collection) => ok(json!({ "collection": collection })),
        Err(crate::error::AppError::DatabaseUnavailable) => bad_request("Database unavailable."),
        Err(crate::error::AppError::Http { message, .. }) => bad_request(&message),
    }
}

async fn delete_collection(State(state): State<AppState>, Path(raw_id): Path<String>) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("A valid collection ID is required.");
    };
    if id <= 0 {
        return bad_request("A valid collection ID is required.");
    }

    let exists = match db::with_conn(&state.pool, move |conn| db::collection_exists(conn, id)).await
    {
        Ok(found) => found,
        Err(crate::error::AppError::DatabaseUnavailable) => {
            return bad_request("Database unavailable.")
        }
        Err(crate::error::AppError::Http { message, .. }) => return bad_request(&message),
    };
    if !exists {
        return not_found("Collection not found.");
    }

    let images_dir = state.data_dir.join("images").join("notes");
    match db::with_conn(&state.pool, move |conn| {
        db::delete_collection(conn, &images_dir, id)
    })
    .await
    {
        Ok(()) => ok(json!({ "success": true })),
        Err(crate::error::AppError::DatabaseUnavailable) => bad_request("Database unavailable."),
        Err(crate::error::AppError::Http { message, .. }) => bad_request(&message),
    }
}

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

async fn operation_status(State(state): State<AppState>) -> Response {
    let status = state
        .ops
        .lock()
        .map(|guard| guard.status())
        .unwrap_or_else(|_| json!({"currentOperation": "idle", "isBusy": false, "startedAt": null, "details": null}));
    ok(status)
}

// ---------------------------------------------------------------------------
// Images (static passthrough)
// ---------------------------------------------------------------------------

/// Query for an image request. The editor app appends `?v=<updated_at>` to
/// every managed image URL, so a present `v` marks the bytes as immutable.
/// `w` asks for an on-demand slide preview no wider than that many pixels.
#[derive(Deserialize, Default)]
struct ImageQuery {
    v: Option<String>,
    w: Option<String>,
}

const MIN_PREVIEW_WIDTH: u32 = 64;
const MAX_PREVIEW_WIDTH: u32 = 4096;
const IMMUTABLE_IMAGE_CACHE: &str = "public, max-age=31536000, immutable";
const REVALIDATE_IMAGE_CACHE: &str = "no-cache";

static PREVIEW_TEMP_SEQUENCE: AtomicU64 = AtomicU64::new(0);

/// Cache keys whose source is already narrow enough (or is a GIF). Re-decoding
/// them on every `?w=` request would burn the blocking pool for no output.
fn skipped_previews() -> &'static Mutex<HashSet<PathBuf>> {
    static SKIPPED: OnceLock<Mutex<HashSet<PathBuf>>> = OnceLock::new();
    SKIPPED.get_or_init(|| Mutex::new(HashSet::new()))
}

fn image_response(bytes: Vec<u8>, content_type: &str, cache_control: &str) -> Response {
    axum::response::Response::builder()
        .status(StatusCode::OK)
        .header(axum::http::header::CONTENT_TYPE, content_type)
        .header(axum::http::header::CACHE_CONTROL, cache_control)
        .body(axum::body::Body::from(bytes))
        .expect("image response builds")
        .into_response()
}

/// Cache key for a resized preview. The source path, requested width, URL
/// version, length and mtime all participate, so replacing a plate or asking
/// for another width never reuses stale pixels. `v` alone would be enough for
/// app-written plates, but the length/mtime pair also covers files edited on
/// disk while the URL stayed the same.
fn preview_cache_path(
    data_dir: &FsPath,
    source: &FsPath,
    width: u32,
    version: Option<&str>,
) -> PathBuf {
    let mut hasher = Sha256::new();
    hasher.update(source.to_string_lossy().as_bytes());
    hasher.update([0]);
    hasher.update(width.to_le_bytes());
    hasher.update([0]);

    if let Some(version) = version {
        hasher.update(version.as_bytes());
    }

    if let Ok(metadata) = std::fs::metadata(source) {
        hasher.update(metadata.len().to_le_bytes());

        if let Ok(modified) = metadata.modified() {
            if let Ok(age) = modified.duration_since(std::time::UNIX_EPOCH) {
                hasher.update(age.as_nanos().to_le_bytes());
            }
        }
    }

    let digest = hasher.finalize();
    let mut name = String::with_capacity(digest.len() * 2 + 5);

    for byte in digest {
        use std::fmt::Write;
        let _ = write!(name, "{byte:02x}");
    }

    data_dir
        .join("cache")
        .join("images")
        .join(format!("{name}.webp"))
}

/// Reads a cached preview or builds one from the source. Returns `None` when
/// the source is already narrow enough, is a GIF, or cannot be decoded: the
/// caller then serves the original bytes, so a preview request never breaks an
/// image that used to work.
async fn read_or_build_preview(
    data_dir: &FsPath,
    source: &FsPath,
    width: u32,
    version: Option<&str>,
) -> Option<Vec<u8>> {
    let cache_path = preview_cache_path(data_dir, source, width, version);

    if skipped_previews()
        .lock()
        .ok()
        .is_some_and(|skipped| skipped.contains(&cache_path))
    {
        return None;
    }

    if let Ok(cached) = tokio::fs::read(&cache_path).await {
        return Some(cached);
    }

    let input = tokio::fs::read(source).await.ok()?;
    let preview = tokio::task::spawn_blocking(move || {
        crate::images::resize_to_webp(&input, width, crate::images::PREVIEW_WEBP_QUALITY)
    })
    .await
    .ok()?
    .ok();

    let Some(preview) = preview else {
        if let Ok(mut skipped) = skipped_previews().lock() {
            skipped.insert(cache_path);
        }

        return None;
    };

    if let Some(parent) = cache_path.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }

    // Two requests for the same key can race; a unique temp name keeps both
    // writes whole and the rename is atomic on the same filesystem.
    let sequence = PREVIEW_TEMP_SEQUENCE.fetch_add(1, Ordering::Relaxed);
    let temp_path = cache_path.with_extension(format!("tmp-{}-{sequence}", std::process::id()));

    if tokio::fs::write(&temp_path, &preview).await.is_ok()
        && tokio::fs::rename(&temp_path, &cache_path).await.is_err()
    {
        let _ = tokio::fs::remove_file(&temp_path).await;
    }

    Some(preview)
}

/// Serves one managed image file from `<data_dir>/images`. Unknown paths
/// answer the same JSON 404 as every other `/api/*` route; traversal
/// attempts that escape the images root are confined, never served.
///
/// A valid `?w=<pixels>` asks for a cached WebP preview. When the source is
/// already narrow (or cannot be resized) the original file is served instead,
/// so the URL works against every image the editor has stored.
async fn serve_image(
    State(state): State<AppState>,
    Path(tail): Path<String>,
    Query(query): Query<ImageQuery>,
) -> Response {
    let images_root = state.data_dir.join("images");
    // Reuse the managed-path resolver so the traversal rule lives in one
    // place (`images.rs`): anything that does not map inside the images root
    // answers the API 404.
    let Some(candidate) =
        crate::images::resolve_local_path(&images_root, &format!("/api/images/{tail}"))
    else {
        return not_found("Not found.");
    };
    let canonical_root = tokio::fs::canonicalize(&images_root).await.ok();
    let canonical = tokio::fs::canonicalize(&candidate).await.ok();
    match (canonical_root, canonical) {
        (Some(root), Some(path)) if path.starts_with(&root) && path.is_file() => {
            // Versioned URLs can never go stale: the app rebuilds the URL
            // from `updated_at` whenever a plate is replaced. An unversioned
            // request keeps the old revalidate-every-time contract so a stale
            // bookmark cannot pin old bytes.
            let cache_control = match query.v.as_deref() {
                Some(version) if !version.is_empty() => IMMUTABLE_IMAGE_CACHE,
                _ => REVALIDATE_IMAGE_CACHE,
            };
            let width = query
                .w
                .as_deref()
                .and_then(|raw| raw.trim().parse::<u32>().ok())
                .filter(|width| (MIN_PREVIEW_WIDTH..=MAX_PREVIEW_WIDTH).contains(width));

            if let Some(width) = width {
                if let Some(preview) =
                    read_or_build_preview(&state.data_dir, &path, width, query.v.as_deref()).await
                {
                    return image_response(preview, "image/webp", cache_control);
                }
            }

            match tokio::fs::read(&path).await {
                Ok(bytes) => {
                    let mime = mime_guess::from_path(&path).first_or_octet_stream();
                    image_response(bytes, mime.essence_str(), cache_control)
                }
                Err(_) => not_found("Not found."),
            }
        }
        _ => not_found("Not found."),
    }
}

pub fn images_router() -> Router<AppState> {
    Router::new().route("/api/images/{*path}", get(serve_image))
}

// ---------------------------------------------------------------------------
// Archive (export / import / delete, each under its exclusive operation)
// ---------------------------------------------------------------------------

pub(crate) fn query_values(params: &[(String, String)], key: &str) -> Option<String> {
    let mut found = false;
    let mut joined = String::new();
    for (name, value) in params {
        if name == key {
            if found {
                joined.push(',');
            }
            joined.push_str(value);
            found = true;
        }
    }
    found.then_some(joined)
}

fn operation_conflict(conflict: crate::ops::OperationConflict) -> Response {
    (conflict.status_code(), Json(conflict.body())).into_response()
}

fn join_failed() -> Response {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "error": "Request failed." })),
    )
        .into_response()
}

fn multipart_failed(error: impl ToString) -> Response {
    archive::ArchiveError::internal(error.to_string()).into_response()
}

async fn export_archive(
    State(state): State<AppState>,
    Query(params): Query<Vec<(String, String)>>,
) -> Response {
    let collections =
        archive::parse_selected_ids(query_values(&params, "collectionIds").as_deref());
    let showcases = archive::parse_selected_ids(query_values(&params, "showcaseIds").as_deref());
    let pool = state.pool.clone();
    let data_dir = state.data_dir.clone();
    let outcome = with_exclusive_operation(&state.ops, "exporting_archive", None, async move {
        tokio::task::spawn_blocking(move || {
            archive::run_export(&pool, &data_dir, collections, showcases)
        })
        .await
    })
    .await;
    let output = match outcome {
        Err(conflict) => return operation_conflict(conflict),
        Ok(Err(_)) => return join_failed(),
        Ok(Ok(Err(error))) => return error.into_response(),
        Ok(Ok(Ok(output))) => output,
    };
    let omitted = archive::encode_omitted_showcases_header(&output.omitted_names);
    match axum::response::Response::builder()
        .status(StatusCode::OK)
        .header(axum::http::header::CONTENT_TYPE, "application/zip")
        .header(
            axum::http::header::CACHE_CONTROL,
            "no-store, no-cache, must-revalidate, proxy-revalidate",
        )
        .header(axum::http::header::PRAGMA, "no-cache")
        .header(axum::http::header::EXPIRES, "0")
        .header(
            axum::http::header::CONTENT_DISPOSITION,
            format!("attachment; filename=\"{}\"", output.filename),
        )
        .header("x-noteharbor-omitted-showcases", omitted)
        .body(axum::body::Body::from(output.zip_bytes))
    {
        Ok(response) => response.into_response(),
        Err(_) => join_failed(),
    }
}

/// The multipart upload's staging directory and optional body `mode` field.
struct StagedArchive {
    stage: tempfile::TempDir,
    body_mode: Option<String>,
}

/// Name of the archive file inside the staging directory.
const UPLOAD_ARCHIVE_FILE: &str = "upload.zip";

async fn import_archive(
    State(state): State<AppState>,
    Query(params): Query<Vec<(String, String)>>,
    multipart: Multipart,
) -> Response {
    let staged = match stage_archive_upload(multipart).await {
        Ok(staged) => staged,
        Err(failure) => return failure,
    };
    finish_import(state, staged, query_values(&params, "mode")).await
}

/// Streams the multipart body to a temp directory. A missing file answers 400
/// even while another operation runs: this check runs before the
/// exclusive-operation guard.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the HTTP response, as in the handler it was split from"
)]
async fn stage_archive_upload(mut multipart: Multipart) -> Result<StagedArchive, Response> {
    // The upload streams straight to disk: archives can be gigabytes, so the
    // file field must never be buffered in memory. The staging directory is
    // kept alive until the blocking import finishes.
    let mut upload_stage: Option<tempfile::TempDir> = None;
    let mut body_mode: Option<String> = None;
    loop {
        let Some(mut field) = multipart.next_field().await.map_err(multipart_failed)? else {
            break;
        };
        let name = field.name().unwrap_or("").to_owned();
        if name == "file" {
            // A repeated file field supersedes the previous one, like the old
            // whole-body read's last-wins assignment.
            let stage = tempfile::TempDir::new().map_err(multipart_failed)?;
            write_file_field(&mut field, &stage).await?;
            upload_stage = Some(stage);
        } else if name == "mode" {
            body_mode = Some(field.text().await.map_err(multipart_failed)?);
        }
    }
    let Some(stage) = upload_stage else {
        return Err(bad_request("Archive file is required."));
    };
    Ok(StagedArchive { stage, body_mode })
}

/// Writes one file field's chunks to `upload.zip`, enforcing the upload cap
/// before each write.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the HTTP response, as in the handler it was split from"
)]
async fn write_file_field(
    field: &mut Field<'_>,
    stage: &tempfile::TempDir,
) -> Result<(), Response> {
    let path = stage.path().join(UPLOAD_ARCHIVE_FILE);
    let mut file = tokio::fs::File::create(&path)
        .await
        .map_err(multipart_failed)?;
    let mut uploaded_bytes: u64 = 0;
    while let Some(chunk) = field.chunk().await.map_err(multipart_failed)? {
        uploaded_bytes += chunk.len() as u64;
        if uploaded_bytes > archive::MAX_ARCHIVE_UPLOAD_BYTES {
            // Close the handle so the staging dir can be cleaned up
            // (Windows holds open files).
            drop(file);
            return Err(archive::ArchiveError::too_large().into_response());
        }
        file.write_all(&chunk).await.map_err(multipart_failed)?;
    }
    file.flush().await.map_err(multipart_failed)?;
    drop(file);
    Ok(())
}

/// Runs the import under the exclusive operation and maps its outcome. Query
/// `mode` wins over the body `mode`.
async fn finish_import(
    state: AppState,
    staged: StagedArchive,
    query_mode: Option<String>,
) -> Response {
    let StagedArchive { stage, body_mode } = staged;
    let path = stage.path().join(UPLOAD_ARCHIVE_FILE);
    let pool = state.pool.clone();
    let data_dir = state.data_dir.clone();
    let outcome = with_exclusive_operation(&state.ops, "importing_archive", None, async move {
        tokio::task::spawn_blocking(move || {
            archive::run_import(
                &pool,
                &data_dir,
                &path,
                query_mode.as_deref(),
                body_mode.as_deref(),
            )
        })
        .await
    })
    .await;
    match outcome {
        Err(conflict) => operation_conflict(conflict),
        Ok(Err(_)) => join_failed(),
        Ok(Ok(Err(error))) => error.into_response(),
        Ok(Ok(Ok(mode))) => {
            ok(json!({ "success": true, "mode": mode, "currentOperation": "idle" }))
        }
    }
}

async fn delete_archive_data(State(state): State<AppState>) -> Response {
    let pool = state.pool.clone();
    let data_dir = state.data_dir.clone();
    let outcome = with_exclusive_operation(&state.ops, "clearing_data", None, async move {
        tokio::task::spawn_blocking(move || {
            let mut conn = pool
                .get()
                .map_err(|_| archive::ArchiveError::unavailable())?;
            archive::clear_live_data(&mut conn, &data_dir)
        })
        .await
    })
    .await;
    match outcome {
        Err(conflict) => operation_conflict(conflict),
        Ok(Err(_)) => join_failed(),
        Ok(Ok(Err(error))) => error.into_response(),
        Ok(Ok(Ok(()))) => ok(json!({ "success": true, "currentOperation": "idle" })),
    }
}

pub fn archive_router() -> Router<AppState> {
    Router::new()
        .route("/api/archive/export", get(export_archive))
        .route("/api/archive/data", delete(delete_archive_data))
}

/// Large-upload route: merged separately in `create_app` so it gets the
/// multi-gigabyte body cap instead of the normal 10 MiB one.
pub fn archive_import_router() -> Router<AppState> {
    Router::new().route("/api/archive/import", post(import_archive))
}

pub fn collections_router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/collections",
            get(list_collections).post(create_collection),
        )
        .route("/api/collections/reorder", post(reorder_collections))
        .route(
            "/api/collections/{id}",
            put(rename_collection).delete(delete_collection),
        )
}

pub fn operations_router() -> Router<AppState> {
    Router::new().route("/api/operations/status", get(operation_status))
}

#[cfg(test)]
mod coverage_tests {
    use super::*;

    #[test]
    fn query_values_joins_repeated_keys_in_order() {
        let params = vec![
            ("a".to_owned(), "1".to_owned()),
            ("b".to_owned(), "2".to_owned()),
            ("a".to_owned(), "3".to_owned()),
        ];
        assert_eq!(query_values(&params, "a"), Some("1,3".to_owned()));
        assert_eq!(query_values(&params, "missing"), None);
    }
}
