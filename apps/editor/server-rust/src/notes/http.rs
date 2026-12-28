//! Notes + tags HTTP layer: routers, handlers, request parsing and the
//! caught-style failure mapping.

use std::collections::{HashMap, HashSet};

use axum::{
    extract::{FromRequest, Multipart, Path, Query, Request, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rusqlite::{params, Connection};
use serde_json::{json, Value};

use crate::{
    db::{self, classify},
    images::ImageRecord,
    js_number,
    routes::{bad_request, created, db_failure, not_found, ok, query_values},
    AppState,
};

use super::{
    image_pipeline::{body_fields, build_next_images, form_to_value, read_multipart, UploadedFile},
    model::{get_note, get_note_in_collection, list_all_notes, list_notes, list_tags, Note},
    projection::{list_all_notes_projected, list_notes_projected, Projection},
    writes::{
        create_note_row, delete_note_row, move_notes_row, normalize_tag_list, normalize_tags,
        parse_owned, reorder_notes_row, sanitize_payload, sibling_notes, update_note_row,
        update_note_tags_row, update_notes_owned_row, MoveMode, NotePayload,
    },
};

// ---------------------------------------------------------------------------
// HTTP layer
// ---------------------------------------------------------------------------

fn status_response(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "error": message }))).into_response()
}

fn app_error_response(error: crate::error::AppError) -> Response {
    match error {
        crate::error::AppError::DatabaseUnavailable => {
            status_response(StatusCode::SERVICE_UNAVAILABLE, "Database unavailable.")
        }
        crate::error::AppError::Http { status, message } => status_response(status, &message),
    }
}

fn captures(collection: Option<Path<Vec<String>>>) -> Vec<String> {
    collection.map(|Path(values)| values).unwrap_or_default()
}

/// Splits a note route's captures into an optional collection id and the
/// note id. A malformed route yields an empty id, which never matches a note.
fn split_note_path(collection: Option<Path<Vec<String>>>) -> (Option<String>, String) {
    let raw = captures(collection);
    match raw.as_slice() {
        [collection_id, id] => (Some(collection_id.clone()), id.clone()),
        [id] => (None, id.clone()),
        _ => (None, String::new()),
    }
}

/// Scoped (`/api/collections/:id/...`, one capture) vs bare (`/api/...`, no
/// capture) collection resolution. `Err(status, message)` preserves the exact
/// status: 400 for `abc`/`0`, 404 for unknown ids.
fn resolve_collection(conn: &Connection, raw: Option<&str>) -> Result<i64, (StatusCode, String)> {
    match raw {
        None => {
            let mut stmt = conn
                .prepare("SELECT id FROM collections ORDER BY display_order ASC, id ASC LIMIT 1")
                .map_err(classify)
                .map_err(|error| {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        error.user_message().to_owned(),
                    )
                })?;
            match stmt.query_row([], |row| row.get::<_, i64>(0)) {
                Ok(id) => Ok(id),
                Err(rusqlite::Error::QueryReturnedNoRows) => Err((
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "No collections available.".to_owned(),
                )),
                Err(error) => Err((
                    StatusCode::INTERNAL_SERVER_ERROR,
                    classify(error).user_message().to_owned(),
                )),
            }
        }
        Some(raw_id) => {
            let Some(id) = js_number(&Value::String(raw_id.to_owned())) else {
                return Err((
                    StatusCode::BAD_REQUEST,
                    "A valid collection ID is required.".to_owned(),
                ));
            };
            if id <= 0 {
                return Err((
                    StatusCode::BAD_REQUEST,
                    "A valid collection ID is required.".to_owned(),
                ));
            }
            let mut stmt = conn
                .prepare("SELECT id FROM collections WHERE id = ?1")
                .map_err(classify)
                .map_err(|error| {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        error.user_message().to_owned(),
                    )
                })?;
            match stmt.query_row(params![id], |_| Ok(())) {
                Ok(()) => Ok(id),
                Err(rusqlite::Error::QueryReturnedNoRows) => {
                    Err((StatusCode::NOT_FOUND, "Collection not found.".to_owned()))
                }
                Err(error) => Err((
                    StatusCode::INTERNAL_SERVER_ERROR,
                    classify(error).user_message().to_owned(),
                )),
            }
        }
    }
}

/// Resolves the collection on its own checkout so handlers stay flat: the
/// `400`/`404`/`500` travels as `AppError::Http` with the exact status.
async fn resolve_collection_id(
    pool: &db::DbPool,
    raw: Option<String>,
) -> Result<i64, crate::error::AppError> {
    let outcome = db::with_conn(pool, move |conn| {
        Ok(resolve_collection(conn, raw.as_deref()))
    })
    .await?;
    outcome.map_err(|(status, message)| crate::error::AppError::Http { status, message })
}

/// Caught-style resolution (POST/PUT/reorder/move): 404 stays 404, everything
/// else in the catch answers 400 with the message.
async fn resolve_for_write(
    pool: &db::DbPool,
    raw: Option<String>,
) -> Result<i64, (StatusCode, String)> {
    resolve_collection_id(pool, raw)
        .await
        .map_err(|error| match error {
            crate::error::AppError::Http {
                status: StatusCode::NOT_FOUND,
                message,
            } => (StatusCode::NOT_FOUND, message),
            crate::error::AppError::DatabaseUnavailable => {
                (StatusCode::BAD_REQUEST, "Database unavailable.".to_owned())
            }
            crate::error::AppError::Http { message, .. } => (StatusCode::BAD_REQUEST, message),
        })
}

/// A hand-gated note write's failure. The write gate's `409` keeps its status
/// and message; everything else answers the route family's 400 like
/// `db_failure`, so no other status changes.
fn write_failure(error: crate::error::AppError) -> Response {
    match &error {
        crate::error::AppError::Http { status, .. } if *status == StatusCode::CONFLICT => {
            app_error_response(error)
        }
        _ => db_failure(error),
    }
}

async fn find_note(
    pool: &db::DbPool,
    collection_id: i64,
    raw_id: &str,
) -> Result<Option<Note>, crate::error::AppError> {
    let Some(note_id) = js_number(&Value::String(raw_id.to_owned())) else {
        return Ok(None);
    };
    db::with_conn(pool, move |conn| {
        get_note_in_collection(conn, note_id, collection_id)
    })
    .await
}

/// Resolves the collection on a bare write route, turning the caught-style
/// failure into the finished HTTP response.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the finished HTTP response"
)]
async fn resolve_write_collection(
    state: &AppState,
    collection: Option<Path<Vec<String>>>,
) -> Result<i64, Response> {
    let raw = captures(collection);
    resolve_for_write(&state.pool, raw.first().cloned())
        .await
        .map_err(|(status, message)| status_response(status, &message))
}

/// Resolves the collection and existing Note an update or move targets.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the finished HTTP response"
)]
async fn note_for_write(
    state: &AppState,
    collection: Option<Path<Vec<String>>>,
) -> Result<(i64, Note), Response> {
    let (raw_collection, raw_id) = split_note_path(collection);
    let collection_id = resolve_for_write(&state.pool, raw_collection)
        .await
        .map_err(|(status, message)| status_response(status, &message))?;
    let existing = find_note(&state.pool, collection_id, &raw_id)
        .await
        .map_err(app_error_response)?;
    let Some(existing) = existing else {
        return Err(not_found("Note not found."));
    };
    Ok((collection_id, existing))
}

/// The parsed POST/PUT body: sanitizer-ready JSON, text fields for the image
/// pipeline, plus any uploaded files.
struct NoteInput {
    body: Value,
    fields: HashMap<String, Vec<String>>,
    files: HashMap<String, UploadedFile>,
}

async fn read_note_input(
    state: &AppState,
    req: Request,
) -> Result<NoteInput, (StatusCode, String)> {
    let is_multipart = req
        .headers()
        .get(axum::http::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|content_type| content_type.starts_with("multipart/form-data"));
    if !is_multipart {
        let bytes = axum::body::to_bytes(req.into_body(), usize::MAX)
            .await
            .map_err(|error| (StatusCode::BAD_REQUEST, error.to_string()))?;
        if bytes.is_empty() {
            let fields = HashMap::new();
            return Ok(NoteInput {
                body: Value::Object(Default::default()),
                fields,
                files: HashMap::new(),
            });
        }
        let body: Value = serde_json::from_slice(&bytes)
            .map_err(|error| (StatusCode::BAD_REQUEST, error.to_string()))?;
        let fields = body_fields(&body);
        return Ok(NoteInput {
            body,
            fields,
            files: HashMap::new(),
        });
    }
    // A malformed multipart body fails in middleware (the multipart layer
    // runs before the route), surfacing as a 500 — same here.
    match Multipart::from_request(req, state).await {
        Err(error) => Err((StatusCode::INTERNAL_SERVER_ERROR, error.to_string())),
        Ok(multipart) => match read_multipart(multipart).await {
            Err(message) => Err((StatusCode::INTERNAL_SERVER_ERROR, message)),
            Ok(input) => {
                let body = form_to_value(&input.fields);
                Ok(NoteInput {
                    body,
                    fields: input.fields,
                    files: input.files,
                })
            }
        },
    }
}

/// Lenient JSON-body read for reorder/move (no multipart there: a
/// non-JSON body parses to nothing and fails the shape checks below).
async fn read_json_body(req: Request) -> Value {
    let Ok(bytes) = axum::body::to_bytes(req.into_body(), usize::MAX).await else {
        return Value::Null;
    };
    if bytes.is_empty() {
        return Value::Null;
    }
    serde_json::from_slice(&bytes).unwrap_or(Value::Null)
}

fn images_json(images: &[ImageRecord]) -> String {
    serde_json::to_value(images)
        .map(|value| value.to_string())
        .unwrap_or_else(|_| "[]".to_owned())
}

/// Parses the bulk routes' `note_ids` array. `empty_message` applies to an
/// empty list; `duplicate_message` (when set) rejects a repeated id with it.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the finished HTTP response"
)]
fn parse_note_ids(
    body: &Value,
    empty_message: &str,
    duplicate_message: Option<&str>,
) -> Result<Vec<i64>, Response> {
    const IDS_MESSAGE: &str = "A valid list of note IDs is required.";
    let Some(raw_ids) = body.get("note_ids").and_then(Value::as_array) else {
        return Err(bad_request(IDS_MESSAGE));
    };
    if raw_ids.is_empty() {
        return Err(bad_request(empty_message));
    }
    let mut note_ids = Vec::with_capacity(raw_ids.len());
    if let Some(message) = duplicate_message {
        let mut seen_ids = HashSet::with_capacity(raw_ids.len());
        for item in raw_ids {
            match js_number(item) {
                Some(id) if id > 0 => {
                    if !seen_ids.insert(id) {
                        return Err(bad_request(message));
                    }
                    note_ids.push(id);
                }
                _ => return Err(bad_request(IDS_MESSAGE)),
            }
        }
    } else {
        for item in raw_ids {
            match js_number(item) {
                Some(id) if id > 0 => note_ids.push(id),
                _ => return Err(bad_request(IDS_MESSAGE)),
            }
        }
    }
    Ok(note_ids)
}

async fn list_notes_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    Query(params): Query<Vec<(String, String)>>,
) -> Result<Response, crate::error::AppError> {
    let raw = captures(collection);
    let scope_all = match query_values(&params, "scope").as_deref() {
        None => false,
        Some("all") if raw.is_empty() => true,
        Some("all") => {
            return Ok(bad_request(
                "The all notes scope is only available on /api/notes.",
            ));
        }
        Some(_) => return Ok(bad_request("Unknown notes scope.")),
    };
    let collection_id = if scope_all {
        None
    } else {
        Some(resolve_collection_id(&state.pool, raw.first().cloned()).await?)
    };
    let projection = match query_values(&params, "fields") {
        None => None,
        Some(raw_fields) => match Projection::parse(&raw_fields) {
            Ok(projection) => Some(projection),
            Err(message) => return Ok(bad_request(&message)),
        },
    };
    let body = db::with_conn(&state.pool, move |conn| match (scope_all, projection) {
        (true, Some(projection)) => {
            list_all_notes_projected(conn, &projection).map(|notes| json!({ "notes": notes }))
        }
        (true, None) => list_all_notes(conn).map(|notes| json!({ "notes": notes })),
        (false, Some(projection)) => list_notes_projected(
            conn,
            collection_id.expect("collection id resolved"),
            &projection,
        )
        .map(|notes| json!({ "notes": notes })),
        (false, None) => list_notes(conn, collection_id.expect("collection id resolved"))
            .map(|notes| json!({ "notes": notes })),
    })
    .await?;
    Ok(ok(body))
}

async fn get_note_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
) -> Result<Response, crate::error::AppError> {
    let (raw_collection, raw_id) = split_note_path(collection);
    let collection_id = resolve_collection_id(&state.pool, raw_collection).await?;
    let note = find_note(&state.pool, collection_id, &raw_id).await?;
    match note {
        Some(note) => Ok(ok(json!({ "note": note }))),
        None => Ok(not_found("Note not found.")),
    }
}

/// `GET /api/notes/{id}/siblings`: the Note's siblings as full Notes, without
/// the Note itself. The client marks the ones already in the Showcase. A
/// non-positive or unparsable id answers 400, an unknown one 404.
async fn list_note_siblings_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
) -> Result<Response, crate::error::AppError> {
    let Some(note_id) = js_number(&Value::String(raw_id)).filter(|id| *id > 0) else {
        return Ok(bad_request("A valid note ID is required."));
    };
    let siblings = db::with_conn(&state.pool, move |conn| {
        let Some(note) = get_note(conn, note_id)? else {
            return Ok(None);
        };
        Ok(Some(sibling_notes(conn, &note)?))
    })
    .await?;
    match siblings {
        Some(siblings) => Ok(ok(json!({ "siblings": siblings }))),
        None => Ok(not_found("Note not found.")),
    }
}

/// The parsed and sanitized body both note write handlers share: the payload
/// the row writes, plus the text fields and uploaded files the image pipeline
/// reads.
struct PreparedNoteWrite {
    payload: NotePayload,
    fields: HashMap<String, Vec<String>>,
    files: HashMap<String, UploadedFile>,
}

/// Reads the POST/PUT body and sanitizes it into a [`PreparedNoteWrite`].
/// `Err` is the finished answer, so callers only return it: a bad body or
/// payload is a 400, a malformed multipart request a 500.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the finished HTTP response"
)]
async fn prepare_note_write(state: &AppState, req: Request) -> Result<PreparedNoteWrite, Response> {
    let input = read_note_input(state, req)
        .await
        .map_err(|(status, message)| status_response(status, &message))?;
    let payload = sanitize_payload(&input.body).map_err(|message| bad_request(&message))?;
    Ok(PreparedNoteWrite {
        payload,
        fields: input.fields,
        files: input.files,
    })
}

impl PreparedNoteWrite {
    /// The note's next image set over `existing`; a pipeline failure is the
    /// route family's 400. Must run after the row exists: the pipeline writes
    /// its files under the note's id.
    #[allow(
        clippy::result_large_err,
        reason = "the Err arm is the finished HTTP response"
    )]
    async fn next_images(
        &self,
        state: &AppState,
        note_id: i64,
        existing: &[ImageRecord],
    ) -> Result<Vec<ImageRecord>, Response> {
        let client = reqwest::Client::new();
        let images_dir = state.data_dir.join("images");
        build_next_images(
            &client,
            &images_dir,
            note_id,
            existing,
            &self.fields,
            &self.files,
        )
        .await
        .map_err(|message| bad_request(&message))
    }
}

/// The image write both handlers make: rewrite the note row with the note's
/// new image set, mapping a failed write through the route family's
/// `write_failure`.
#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the finished HTTP response"
)]
async fn persist_note_images(
    state: &AppState,
    note_id: i64,
    collection_id: i64,
    payload: NotePayload,
    images: &[ImageRecord],
) -> Result<Note, Response> {
    let stored = images_json(images);
    let images_dir = state.data_dir.join("images");
    state
        .with_write_conn(move |conn| {
            update_note_row(conn, &images_dir, note_id, collection_id, &payload, &stored)
        })
        .await
        .map_err(write_failure)
}

async fn create_note_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let collection_id = match resolve_write_collection(&state, collection).await {
        Ok(id) => id,
        Err(response) => return response,
    };
    let prepared = match prepare_note_write(&state, req).await {
        Ok(prepared) => prepared,
        Err(response) => return response,
    };
    if prepared.payload.denomination.is_empty() {
        return bad_request("Denomination is required.");
    }
    let create_payload = prepared.payload.clone();
    let inserted = state
        .with_write_conn(move |conn| create_note_row(conn, collection_id, &create_payload, "[]"))
        .await;
    let note = match inserted {
        Ok(note) => note,
        Err(error) => return write_failure(error),
    };
    let images = match prepared.next_images(&state, note.id, &[]).await {
        Ok(images) => images,
        Err(response) => return response,
    };
    // No images: the row inserted above is already the whole answer.
    if images.is_empty() {
        return created(json!({ "note": note }));
    }
    match persist_note_images(&state, note.id, collection_id, prepared.payload, &images).await {
        Ok(note) => created(json!({ "note": note })),
        Err(response) => response,
    }
}

async fn update_note_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let (collection_id, existing) = match note_for_write(&state, collection).await {
        Ok(found) => found,
        Err(response) => return response,
    };
    let prepared = match prepare_note_write(&state, req).await {
        Ok(prepared) => prepared,
        Err(response) => return response,
    };
    let images = match prepared
        .next_images(&state, existing.id, &existing.images)
        .await
    {
        Ok(images) => images,
        Err(response) => return response,
    };
    match persist_note_images(
        &state,
        existing.id,
        collection_id,
        prepared.payload,
        &images,
    )
    .await
    {
        Ok(note) => ok(json!({ "note": note })),
        Err(response) => response,
    }
}

async fn delete_note_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
) -> Result<Response, crate::error::AppError> {
    let (raw_collection, raw_id) = split_note_path(collection);
    let collection_id = resolve_collection_id(&state.pool, raw_collection).await?;
    let existing = find_note(&state.pool, collection_id, &raw_id).await?;
    let Some(existing) = existing else {
        return Ok(not_found("Note not found."));
    };
    let images_dir = state.data_dir.join("images");
    db::with_conn(&state.pool, move |conn| {
        delete_note_row(
            conn,
            &images_dir,
            existing.id,
            collection_id,
            existing.display_order,
        )
    })
    .await?;
    Ok(ok(json!({ "success": true })))
}

async fn reorder_notes_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let collection_id = match resolve_write_collection(&state, collection).await {
        Ok(id) => id,
        Err(response) => return response,
    };
    let body = read_json_body(req).await;
    const REQUIRED: &str = "A full ordered list of note IDs is required.";
    const PERMUTATION: &str = "Reorder request must include every note exactly once.";
    let Some(ids) = body.get("ids").and_then(Value::as_array) else {
        return bad_request(REQUIRED);
    };
    let mut ordered = Vec::with_capacity(ids.len());
    for item in ids {
        match js_number(item) {
            Some(id) => ordered.push(id),
            // `Number(x)` is NaN: it can never join the permutation, so the
            // reorder fails exactly like Node's membership check.
            None => return bad_request(PERMUTATION),
        }
    }
    match db::with_conn(&state.pool, move |conn| {
        reorder_notes_row(conn, &ordered, collection_id)
    })
    .await
    {
        Ok(notes) => ok(json!({ "notes": notes })),
        Err(error) => db_failure(error),
    }
}

/// The destination checks every move shares, in the documented order: target,
/// same-collection, target existence, mode, reference. The two handlers differ
/// only in the sentence they use when the target is the source.
struct MoveTarget {
    collection_id: i64,
    mode: MoveMode,
    reference_id: Option<i64>,
}

#[allow(
    clippy::result_large_err,
    reason = "the Err arm is the finished HTTP response"
)]
async fn read_move_target(
    pool: &db::DbPool,
    body: &Value,
    source_collection_id: i64,
    same_collection_message: &str,
) -> Result<MoveTarget, Response> {
    let Some(target_collection_id) = body
        .get("target_collection_id")
        .and_then(js_number)
        .filter(|id| *id > 0)
    else {
        return Err(bad_request("A valid target collection ID is required."));
    };
    if target_collection_id == source_collection_id {
        return Err(bad_request(same_collection_message));
    }
    let target_exists = db::with_conn(pool, move |conn| {
        db::collection_exists(conn, target_collection_id)
    })
    .await;
    match target_exists {
        Ok(true) => {}
        Ok(false) => return Err(not_found("Target collection not found.")),
        Err(error) => return Err(db_failure(error)),
    }

    let Some(mode) = MoveMode::parse(body.get("position_mode")) else {
        return Err(bad_request("A valid position mode is required."));
    };
    let reference_id = match body.get("position_reference_id") {
        None | Some(Value::Null) => None,
        Some(value) => js_number(value),
    };
    if matches!(mode, MoveMode::Before | MoveMode::After) && reference_id.is_none() {
        return Err(bad_request(
            "A reference note is required for this position.",
        ));
    }

    Ok(MoveTarget {
        collection_id: target_collection_id,
        mode,
        reference_id,
    })
}

async fn move_note_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let (collection_id, existing) = match note_for_write(&state, collection).await {
        Ok(found) => found,
        Err(response) => return response,
    };
    let body = read_json_body(req).await;
    let target = match read_move_target(
        &state.pool,
        &body,
        collection_id,
        "Note is already in this collection.",
    )
    .await
    {
        Ok(target) => target,
        Err(response) => return response,
    };

    match db::with_conn(&state.pool, move |conn| {
        move_notes_row(
            conn,
            &[existing.id],
            collection_id,
            target.collection_id,
            target.mode,
            target.reference_id,
        )
    })
    .await
    {
        Ok(mut notes) => match notes.pop() {
            Some(note) => ok(json!({ "note": note })),
            None => bad_request("Note not found."),
        },
        Err(error) => db_failure(error),
    }
}

async fn move_notes_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let collection_id = match resolve_write_collection(&state, collection).await {
        Ok(id) => id,
        Err(response) => return response,
    };
    let body = read_json_body(req).await;
    let target = match read_move_target(
        &state.pool,
        &body,
        collection_id,
        "Notes are already in this collection.",
    )
    .await
    {
        Ok(target) => target,
        Err(response) => return response,
    };

    let note_ids = match parse_note_ids(&body, "Select at least one note to move.", None) {
        Ok(ids) => ids,
        Err(response) => return response,
    };

    match db::with_conn(&state.pool, move |conn| {
        move_notes_row(
            conn,
            &note_ids,
            collection_id,
            target.collection_id,
            target.mode,
            target.reference_id,
        )
    })
    .await
    {
        Ok(notes) => ok(json!({ "notes": notes })),
        Err(error) => db_failure(error),
    }
}

async fn update_notes_tags_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let collection_id = match resolve_write_collection(&state, collection).await {
        Ok(id) => id,
        Err(response) => return response,
    };
    let body = read_json_body(req).await;

    let note_ids = match parse_note_ids(
        &body,
        "Select at least one note.",
        Some("Each note can only be tagged once."),
    ) {
        Ok(ids) => ids,
        Err(response) => return response,
    };

    let add = normalize_tag_list(&normalize_tags(body.get("add")));
    let remove = normalize_tag_list(&normalize_tags(body.get("remove")));
    if add.is_empty() && remove.is_empty() {
        return bad_request("Select at least one tag to add or remove.");
    }
    let remove_keys: HashSet<String> = remove.iter().map(|name| name.to_lowercase()).collect();
    if add
        .iter()
        .any(|name| remove_keys.contains(&name.to_lowercase()))
    {
        return bad_request("A tag cannot be added and removed in the same request.");
    }

    // Unknown and foreign ids reject before the write, so the answer is the
    // documented 404 instead of a generic 400 and nothing is touched.
    match db::with_conn(&state.pool, move |conn| {
        update_note_tags_row(conn, &note_ids, &add, &remove, collection_id)
    })
    .await
    {
        Ok(Some(notes)) => ok(json!({ "notes": notes })),
        Ok(None) => not_found("Note not found."),
        Err(error) => db_failure(error),
    }
}

async fn update_notes_owned_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
    req: Request,
) -> Response {
    let collection_id = match resolve_write_collection(&state, collection).await {
        Ok(id) => id,
        Err(response) => return response,
    };
    let body = read_json_body(req).await;

    let note_ids = match parse_note_ids(
        &body,
        "Select at least one note.",
        Some("Each note can only be updated once."),
    ) {
        Ok(ids) => ids,
        Err(response) => return response,
    };

    let Some(raw_owned) = body.get("owned") else {
        return bad_request("owned must be a boolean.");
    };
    let owned = match parse_owned(raw_owned) {
        Ok(owned) => owned,
        Err(message) => return bad_request(&message),
    };

    match db::with_conn(&state.pool, move |conn| {
        update_notes_owned_row(conn, &note_ids, owned, collection_id)
    })
    .await
    {
        Ok(Some(notes)) => ok(json!({ "notes": notes })),
        Ok(None) => not_found("Note not found."),
        Err(error) => db_failure(error),
    }
}

async fn list_tags_handler(
    State(state): State<AppState>,
    collection: Option<Path<Vec<String>>>,
) -> Result<Response, crate::error::AppError> {
    let raw = captures(collection);
    let collection_id = resolve_collection_id(&state.pool, raw.first().cloned()).await?;
    let tags = db::with_conn(&state.pool, move |conn| list_tags(conn, collection_id)).await?;
    Ok(ok(json!({ "tags": tags })))
}

pub fn notes_router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/collections/{collectionId}/notes",
            get(list_notes_handler).post(create_note_handler),
        )
        .route(
            "/api/collections/{collectionId}/notes/reorder",
            post(reorder_notes_handler),
        )
        .route(
            "/api/collections/{collectionId}/notes/move",
            post(move_notes_handler),
        )
        .route(
            "/api/collections/{collectionId}/notes/tags",
            post(update_notes_tags_handler),
        )
        .route(
            "/api/collections/{collectionId}/notes/ownership",
            post(update_notes_owned_handler),
        )
        .route(
            "/api/collections/{collectionId}/notes/{id}",
            get(get_note_handler)
                .put(update_note_handler)
                .delete(delete_note_handler),
        )
        .route(
            "/api/collections/{collectionId}/notes/{id}/move",
            post(move_note_handler),
        )
        .route(
            "/api/notes",
            get(list_notes_handler).post(create_note_handler),
        )
        .route("/api/notes/reorder", post(reorder_notes_handler))
        .route(
            "/api/notes/{id}",
            get(get_note_handler)
                .put(update_note_handler)
                .delete(delete_note_handler),
        )
        .route("/api/notes/{id}/siblings", get(list_note_siblings_handler))
        .route("/api/notes/{id}/move", post(move_note_handler))
}

pub fn tags_router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/collections/{collectionId}/tags",
            get(list_tags_handler),
        )
        .route(
            "/api/collections/{collectionId}/tags/suggestions",
            get(list_tags_handler),
        )
        .route("/api/tags", get(list_tags_handler))
        .route("/api/tags/suggestions", get(list_tags_handler))
}
