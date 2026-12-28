//! Ticket 09 parity: HTTP-level port of `notes.test.js`, `tags.test.js` and
//! the `move.test.js` scenarios (via the move route), plus multipart
//! upload/flag coverage from `routes/notes.js`.

use axum::{
    body::Body,
    http::{Request, StatusCode},
    Router,
};
use serde_json::{json, Value};
use tower::ServiceExt;

use editor_server_rust::{create_app, db, AppState, DbPool};

fn fresh_state() -> (tempfile::TempDir, AppState) {
    let dir = tempfile::tempdir().expect("tempdir");
    let pool: DbPool = db::open_pool(&dir.path().join("banknotes.db")).expect("pool opens");
    let state = AppState::test(pool, dir.path().to_path_buf());
    (dir, state)
}

async fn call(app: Router, method: &str, path: &str, body: Option<Value>) -> (StatusCode, Value) {
    let bytes = body.map(|value| serde_json::to_vec(&value).expect("body serializes"));
    let mut builder = Request::builder().method(method).uri(path);
    if bytes.is_some() {
        builder = builder.header("content-type", "application/json");
    }
    let request = builder
        .body(Body::from(bytes.unwrap_or_default()))
        .expect("request builds");
    let response = app.oneshot(request).await.expect("service answers");
    let status = response.status();
    let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let parsed: Value = serde_json::from_slice(&raw).expect("body is JSON");
    (status, parsed)
}

async fn call_multipart(
    app: Router,
    method: &str,
    path: &str,
    body: Vec<u8>,
    boundary: &str,
) -> (StatusCode, Value) {
    let request = Request::builder()
        .method(method)
        .uri(path)
        .header(
            "content-type",
            format!("multipart/form-data; boundary={boundary}"),
        )
        .body(Body::from(body))
        .expect("request builds");
    let response = app.oneshot(request).await.expect("service answers");
    let status = response.status();
    let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let parsed: Value = serde_json::from_slice(&raw).expect("body is JSON");
    (status, parsed)
}

fn multipart_body(boundary: &str, parts: Vec<(&str, Option<&str>, &[u8], &str)>) -> Vec<u8> {
    let mut body = Vec::new();
    for (name, filename, bytes, content_type) in parts {
        body.extend_from_slice(format!("--{boundary}\r\n").as_bytes());
        if let Some(filename) = filename {
            body.extend_from_slice(
                format!(
                    "Content-Disposition: form-data; name=\"{name}\"; filename=\"{filename}\"\r\n"
                )
                .as_bytes(),
            );
        } else {
            body.extend_from_slice(
                format!("Content-Disposition: form-data; name=\"{name}\"\r\n").as_bytes(),
            );
        }
        body.extend_from_slice(format!("Content-Type: {content_type}\r\n\r\n").as_bytes());
        body.extend_from_slice(bytes);
        body.extend_from_slice(b"\r\n");
    }
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    body
}

fn png_bytes(width: u32, height: u32) -> Vec<u8> {
    let image = image::RgbImage::from_pixel(width, height, image::Rgb([200, 100, 50]));
    let mut out = Vec::new();
    image::DynamicImage::ImageRgb8(image)
        .write_to(&mut std::io::Cursor::new(&mut out), image::ImageFormat::Png)
        .expect("encode");
    out
}

async fn create_collection(app: Router, name: &str) -> Value {
    let (status, body) = call(
        app,
        "POST",
        "/api/collections",
        Some(json!({ "name": name })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body:?}");
    body["collection"].clone()
}

fn note_payload(denomination: &str) -> Value {
    json!({
        "denomination": denomination,
        "issue_date": "",
        "catalog_number": "",
        "grading_company": "",
        "grade": "",
        "watermark": "",
        "serial": "",
        "url": "",
        "notes": "",
        "tags": [],
        "scraped_data": null,
    })
}

async fn create_note(app: Router, collection_id: i64, overrides: Value) -> Value {
    let mut payload = note_payload("5 Lei");
    for (key, value) in overrides.as_object().expect("overrides object") {
        payload[key] = value.clone();
    }
    let (status, body) = call(
        app,
        "POST",
        &format!("/api/collections/{collection_id}/notes"),
        Some(payload),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body:?}");
    body["note"].clone()
}

// --- notes.test.js ----------------------------------------------------------

#[tokio::test]
async fn note_created_is_retrievable_with_tags() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Retrieve").await;
    let id = collection["id"].as_i64().unwrap();

    let created = create_note(
        app.clone(),
        id,
        json!({ "denomination": "5 Lei", "tags": ["paper", "old"] }),
    )
    .await;
    assert_eq!(created["denomination"], json!("5 Lei"));

    let (status, body) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes/{}", created["id"]),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["note"]["denomination"], json!("5 Lei"));
    let mut tags: Vec<String> = body["note"]["tags"]
        .as_array()
        .unwrap()
        .iter()
        .map(|tag| tag["name"].as_str().unwrap().to_owned())
        .collect();
    tags.sort();
    assert_eq!(tags, vec!["old", "paper"]);
}

#[tokio::test]
async fn note_owned_defaults_false_when_the_payload_omits_it() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Default").await;
    let id = collection["id"].as_i64().unwrap();

    let created = create_note(app.clone(), id, json!({})).await;
    assert_eq!(created["owned"], json!(false));

    let (_, reread) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes/{}", created["id"]),
        None,
    )
    .await;
    assert_eq!(reread["note"]["owned"], json!(false));

    // The property is a boolean in the projected list too, not a 0/1 column.
    let (status, listed) = call(
        app,
        "GET",
        &format!("/api/collections/{id}/notes?fields=id,owned"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{listed:?}");
    assert_eq!(listed["notes"][0]["owned"], json!(false));
}

#[tokio::test]
async fn note_owned_can_be_created_false_and_updated_both_ways() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Update").await;
    let id = collection["id"].as_i64().unwrap();

    let created = create_note(app.clone(), id, json!({ "owned": false })).await;
    assert_eq!(created["owned"], json!(false));
    let note_id = created["id"].as_i64().unwrap();
    let path = format!("/api/collections/{id}/notes/{note_id}");

    // Both directions, so a default cannot mask an ignored write.
    for owned in [true, false] {
        let (status, body) = call(
            app.clone(),
            "PUT",
            &path,
            Some(json!({ "denomination": "5 Lei", "owned": owned })),
        )
        .await;
        assert_eq!(status, StatusCode::OK, "{body:?}");
        assert_eq!(body["note"]["owned"], json!(owned));

        let (_, reread) = call(app.clone(), "GET", &path, None).await;
        assert_eq!(reread["note"]["owned"], json!(owned));
    }
}

#[tokio::test]
async fn note_update_without_owned_restores_the_default() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Reset").await;
    let id = collection["id"].as_i64().unwrap();
    let created = create_note(app.clone(), id, json!({ "owned": true })).await;
    let note_id = created["id"].as_i64().unwrap();

    // An update replaces the whole payload, so an omitted flag falls back to
    // the schema default rather than silently keeping the old value.
    let (status, body) = call(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        Some(json!({ "denomination": "5 Lei" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(body["note"]["owned"], json!(false));
}

#[tokio::test]
async fn bulk_ownership_marks_several_notes_both_ways() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Bulk").await;
    let id = collection["id"].as_i64().unwrap();
    let first = create_note(app.clone(), id, json!({ "denomination": "1 Leu" })).await;
    let second = create_note(app.clone(), id, json!({ "denomination": "5 Lei" })).await;
    let third = create_note(app.clone(), id, json!({ "denomination": "10 Lei" })).await;
    let note_ids = vec![
        first["id"].as_i64().unwrap(),
        second["id"].as_i64().unwrap(),
        third["id"].as_i64().unwrap(),
    ];
    let path = format!("/api/collections/{id}/notes/ownership");

    let (status, body) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({ "note_ids": [note_ids[1], note_ids[0]], "owned": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(body["notes"][0]["id"], json!(note_ids[1]));
    assert_eq!(body["notes"][0]["owned"], json!(true));
    assert_eq!(body["notes"][1]["id"], json!(note_ids[0]));
    assert_eq!(body["notes"][1]["owned"], json!(true));

    // Untouched notes keep their flag.
    let (_, reread) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes/{}", note_ids[2]),
        None,
    )
    .await;
    assert_eq!(reread["note"]["owned"], json!(false));

    let (status, body) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({ "note_ids": note_ids, "owned": false })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert!(body["notes"]
        .as_array()
        .unwrap()
        .iter()
        .all(|note| note["owned"] == json!(false)));
}

#[tokio::test]
async fn bulk_ownership_is_all_or_nothing_on_an_unknown_id() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Bulk 404").await;
    let id = collection["id"].as_i64().unwrap();
    let note = create_note(app.clone(), id, json!({ "owned": false })).await;
    let note_id = note["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/ownership"),
        Some(json!({ "note_ids": [note_id, 999_999], "owned": true })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "{body:?}");

    let (_, reread) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes/{note_id}"),
        None,
    )
    .await;
    assert_eq!(reread["note"]["owned"], json!(false));
}

#[tokio::test]
async fn bulk_ownership_rejects_a_missing_or_invalid_flag() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Bulk Invalid").await;
    let id = collection["id"].as_i64().unwrap();
    let note = create_note(app.clone(), id, json!({})).await;
    let note_id = note["id"].as_i64().unwrap();
    let path = format!("/api/collections/{id}/notes/ownership");

    for body in [
        json!({ "note_ids": [note_id] }),
        json!({ "note_ids": [note_id], "owned": "maybe" }),
        json!({ "note_ids": [note_id], "owned": {} }),
        json!({ "note_ids": [], "owned": true }),
        json!({ "note_ids": [note_id, note_id], "owned": true }),
    ] {
        let (status, answer) = call(app.clone(), "POST", &path, Some(body)).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{answer:?}");
    }
}

#[tokio::test]
async fn note_owned_rejects_a_non_boolean_body() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Owned Invalid").await;
    let id = collection["id"].as_i64().unwrap();

    for bad in [json!("maybe"), json!({}), json!([])] {
        let (status, body) = call(
            app.clone(),
            "POST",
            &format!("/api/collections/{id}/notes"),
            Some(json!({ "denomination": "5 Lei", "owned": bad })),
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{body:?}");
        assert!(
            body["error"]
                .as_str()
                .unwrap()
                .contains("owned must be a boolean"),
            "{body:?}"
        );
    }
}

#[tokio::test]
async fn note_create_without_denomination_is_rejected() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Required").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, body) = call(
        app,
        "POST",
        &format!("/api/collections/{id}/notes"),
        Some(json!({ "denomination": "   " })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(
        body["error"]
            .as_str()
            .unwrap()
            .contains("Denomination is required"),
        "{body:?}"
    );
}

#[tokio::test]
async fn note_create_with_unparsable_scraped_data_is_rejected() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Scraped").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, body) = call(
        app,
        "POST",
        &format!("/api/collections/{id}/notes"),
        Some(json!({ "denomination": "5 Lei", "scraped_data": "{oops" })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(
        body["error"]
            .as_str()
            .unwrap()
            .contains("Invalid scraped_data payload"),
        "{body:?}"
    );
}

#[tokio::test]
async fn note_read_unknown_answers_404() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Missing").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, _) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes/999999"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    for bad_id in ["abc", "2.5", "0", "-3"] {
        let (status, body) = call(
            app.clone(),
            "GET",
            &format!("/api/collections/{id}/notes/{bad_id}"),
            None,
        )
        .await;
        assert_eq!(status, StatusCode::NOT_FOUND, "id {bad_id}");
        assert_eq!(body, json!({ "error": "Note not found." }));
    }
}

#[tokio::test]
async fn notes_invalid_collection_is_400_and_unknown_is_404() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);

    let (status, body) = call(app.clone(), "GET", "/api/collections/nope/notes", None).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body,
        json!({ "error": "A valid collection ID is required." })
    );

    let (status, body) = call(app.clone(), "GET", "/api/collections/999999/notes", None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({ "error": "Collection not found." }));
}

// --- field projection --------------------------------------------------------

#[tokio::test]
async fn list_projection_returns_only_the_requested_fields() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Projection Fields").await;
    let id = collection["id"].as_i64().unwrap();
    create_note(
        app.clone(),
        id,
        json!({
            "denomination": "5 Lei",
            "catalog_number": "Fr. 1",
            "notes": "hidden text",
            "tags": ["paper"],
            "scraped_data": { "details": { "grade": "66" } },
        }),
    )
    .await;

    let (status, body) = call(
        app,
        "GET",
        &format!("/api/collections/{id}/notes?fields=id,catalog_number,tags"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");

    let note = &body["notes"][0];
    let mut keys: Vec<&str> = note
        .as_object()
        .unwrap()
        .keys()
        .map(String::as_str)
        .collect();
    keys.sort();
    assert_eq!(keys, vec!["catalog_number", "id", "tags"]);
    assert_eq!(note["catalog_number"], json!("Fr. 1"));
    assert_eq!(note["tags"], json!([{ "id": 1, "name": "paper" }]));
}

#[tokio::test]
async fn list_projection_keeps_the_parsed_scraped_data_shape() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Projection Shapes").await;
    let id = collection["id"].as_i64().unwrap();
    create_note(
        app.clone(),
        id,
        json!({ "denomination": "5 Lei", "scraped_data": { "details": { "grade": "66" } } }),
    )
    .await;

    let (_, body) = call(
        app,
        "GET",
        &format!("/api/collections/{id}/notes?fields=id,scraped_data,images"),
        None,
    )
    .await;
    assert_eq!(
        body["notes"][0]["scraped_data"],
        json!({ "details": { "grade": "66" } })
    );
    assert_eq!(body["notes"][0]["images"], json!([]));
}

#[tokio::test]
async fn list_without_fields_keeps_the_full_note() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Projection Full").await;
    let id = collection["id"].as_i64().unwrap();
    create_note(
        app.clone(),
        id,
        json!({ "denomination": "5 Lei", "notes": "kept", "scraped_data": { "details": {} } }),
    )
    .await;

    let (_, body) = call(app, "GET", &format!("/api/collections/{id}/notes"), None).await;
    assert_eq!(body["notes"][0]["notes"], json!("kept"));
    assert_eq!(body["notes"][0]["scraped_data"], json!({ "details": {} }));
    assert_eq!(body["notes"][0]["images"], json!([]));
}

#[tokio::test]
async fn list_projection_rejects_unknown_and_empty_fields() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Projection Errors").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes?fields=id,secret"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body, json!({ "error": "Unknown note field: secret." }));

    let (status, body) = call(
        app,
        "GET",
        &format!("/api/collections/{id}/notes?fields=,"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body,
        json!({ "error": "The fields query names no note fields." })
    );
}

#[tokio::test]
async fn note_update_persists_through_reread() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Update").await;
    let id = collection["id"].as_i64().unwrap();
    let created = create_note(
        app.clone(),
        id,
        json!({ "denomination": "1 Leu", "notes": "before" }),
    )
    .await;
    let note_id = created["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        Some(json!({ "denomination": "10 Lei", "notes": "after", "tags": [] })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(body["note"]["denomination"], json!("10 Lei"));

    let (_, reread) = call(
        app,
        "GET",
        &format!("/api/collections/{id}/notes/{note_id}"),
        None,
    )
    .await;
    assert_eq!(reread["note"]["notes"], json!("after"));
}

#[tokio::test]
async fn note_update_unknown_answers_404() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Update Missing").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, _) = call(
        app,
        "PUT",
        &format!("/api/collections/{id}/notes/999999"),
        Some(json!({ "denomination": "10 Lei" })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn note_delete_stays_deleted_and_compacts_order() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Delete").await;
    let id = collection["id"].as_i64().unwrap();
    let first = create_note(app.clone(), id, json!({ "denomination": "1 Leu" })).await;
    let second = create_note(app.clone(), id, json!({ "denomination": "2 Lei" })).await;

    let (status, body) = call(
        app.clone(),
        "DELETE",
        &format!("/api/collections/{id}/notes/{}", first["id"]),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, json!({ "success": true }));

    let (status, _) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes/{}", first["id"]),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, listed) = call(app, "GET", &format!("/api/collections/{id}/notes"), None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(listed["notes"].as_array().unwrap().len(), 1);
    assert_eq!(listed["notes"][0]["id"], second["id"]);
    assert_eq!(listed["notes"][0]["display_order"], json!(1));
}

#[tokio::test]
async fn notes_reorder_persists_and_rejects_partial() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Reorder").await;
    let id = collection["id"].as_i64().unwrap();
    let first = create_note(app.clone(), id, json!({ "denomination": "1 Leu" })).await;
    let second = create_note(app.clone(), id, json!({ "denomination": "2 Lei" })).await;

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/reorder"),
        Some(json!({ "ids": [second["id"], first["id"]] })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(body["notes"][0]["id"], second["id"]);
    assert_eq!(body["notes"][1]["id"], first["id"]);

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/reorder"),
        Some(json!({ "ids": [first["id"]] })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body,
        json!({ "error": "Reorder request must include every note exactly once." })
    );

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/reorder"),
        Some(json!({ "ids": "nope" })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body,
        json!({ "error": "A full ordered list of note IDs is required." })
    );
}

#[tokio::test]
async fn notes_move_validates_target_and_position_first() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Notes Move From").await;
    let id = collection["id"].as_i64().unwrap();
    let created = create_note(app.clone(), id, json!({})).await;
    let note_id = created["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/{note_id}/move"),
        Some(json!({ "target_collection_id": id, "position_mode": "end" })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(
        body["error"]
            .as_str()
            .unwrap()
            .contains("already in this collection"),
        "{body:?}"
    );

    // A bad mode against a missing target is 404: target checks run first.
    let (status, _) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/{note_id}/move"),
        Some(json!({ "target_collection_id": id + 1000, "position_mode": "middle" })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let other = create_collection(app.clone(), "Notes Move To").await;
    let other_id = other["id"].as_i64().unwrap();
    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/{note_id}/move"),
        Some(json!({ "target_collection_id": other_id, "position_mode": "before" })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(
        body["error"].as_str().unwrap().contains("reference note"),
        "{body:?}"
    );
}

// --- tags.test.js -----------------------------------------------------------

#[tokio::test]
async fn tags_fresh_collection_reports_none() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Tags Empty").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, body) = call(app, "GET", &format!("/api/collections/{id}/tags"), None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, json!({ "tags": [] }));
}

#[tokio::test]
async fn tags_used_by_notes_listed_once_and_sorted() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Tags Listed").await;
    let id = collection["id"].as_i64().unwrap();

    create_note(app.clone(), id, json!({ "tags": ["bimetal", "anchor"] })).await;
    create_note(
        app.clone(),
        id,
        json!({ "tags": ["anchor", "commemorative"] }),
    )
    .await;

    let (_, body) = call(app, "GET", &format!("/api/collections/{id}/tags"), None).await;
    let names: Vec<String> = body["tags"]
        .as_array()
        .unwrap()
        .iter()
        .map(|tag| tag["name"].as_str().unwrap().to_owned())
        .collect();
    assert_eq!(names, vec!["anchor", "bimetal", "commemorative"]);
}

#[tokio::test]
async fn tags_suggestions_mirror_the_list() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Tags Suggestions").await;
    let id = collection["id"].as_i64().unwrap();
    create_note(app.clone(), id, json!({ "tags": ["paper"] })).await;

    let (status, body) = call(
        app,
        "GET",
        &format!("/api/collections/{id}/tags/suggestions"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["tags"][0]["name"], json!("paper"));
}

#[tokio::test]
async fn tags_are_scoped_per_collection() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let first = create_collection(app.clone(), "Tags Scope A").await;
    let second = create_collection(app.clone(), "Tags Scope B").await;

    create_note(
        app.clone(),
        first["id"].as_i64().unwrap(),
        json!({ "tags": ["only-a"] }),
    )
    .await;

    let (_, body) = call(
        app,
        "GET",
        &format!("/api/collections/{}/tags", second["id"].as_i64().unwrap()),
        None,
    )
    .await;
    assert_eq!(body, json!({ "tags": [] }));
}

#[tokio::test]
async fn tags_invalid_collection_is_400_and_unknown_is_404() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);

    let (status, _) = call(app.clone(), "GET", "/api/collections/nope/tags", None).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, _) = call(app.clone(), "GET", "/api/collections/999999/tags", None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

// --- move.test.js scenarios (through the route) -----------------------------

async fn ordered_ids(app: Router, collection_id: i64) -> Vec<i64> {
    let (_, body) = call(
        app,
        "GET",
        &format!("/api/collections/{collection_id}/notes"),
        None,
    )
    .await;
    body["notes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|note| note["id"].as_i64().unwrap())
        .collect()
}

#[tokio::test]
async fn move_appends_to_empty_destination() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Move Source A").await;
    let target = create_collection(app.clone(), "Move Target A").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );
    let note = create_note(app.clone(), source_id, json!({ "denomination": "100 Lei" })).await;
    let note_id = note["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{source_id}/notes/{note_id}/move"),
        Some(json!({ "target_collection_id": target_id, "position_mode": "end" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(body["note"]["collection_id"], json!(target_id));
    assert_eq!(body["note"]["display_order"], json!(1));
    assert_eq!(ordered_ids(app.clone(), target_id).await, vec![note_id]);
    assert!(ordered_ids(app.clone(), source_id).await.is_empty());
}

#[tokio::test]
async fn move_before_unknown_reference_appends() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Move Source B").await;
    let target = create_collection(app.clone(), "Move Target B").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );
    let note = create_note(app.clone(), source_id, json!({})).await;
    let note_id = note["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{source_id}/notes/{note_id}/move"),
        Some(json!({
            "target_collection_id": target_id,
            "position_mode": "before",
            "position_reference_id": 999999,
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(ordered_ids(app, target_id).await, vec![note_id]);
}

#[tokio::test]
async fn move_positions_and_compacts_source_order() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Move Source C").await;
    let target = create_collection(app.clone(), "Move Target C").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );

    let note_a = create_note(app.clone(), source_id, json!({ "notes": "A" })).await;
    let note_b = create_note(app.clone(), source_id, json!({ "notes": "B" })).await;
    let note_c = create_note(app.clone(), source_id, json!({ "notes": "C" })).await;
    let note_x = create_note(app.clone(), target_id, json!({ "notes": "X" })).await;
    let note_y = create_note(app.clone(), target_id, json!({ "notes": "Y" })).await;
    let (aid, bid, cid, xid, yid) = (
        note_a["id"].as_i64().unwrap(),
        note_b["id"].as_i64().unwrap(),
        note_c["id"].as_i64().unwrap(),
        note_x["id"].as_i64().unwrap(),
        note_y["id"].as_i64().unwrap(),
    );

    async fn move_it(
        app: Router,
        path: String,
        target_id: i64,
        mode: &str,
        reference: Option<i64>,
    ) -> (StatusCode, Value) {
        let reference = reference.map(|id| json!(id)).unwrap_or(Value::Null);
        call(
            app,
            "POST",
            &path,
            Some(json!({
                "target_collection_id": target_id,
                "position_mode": mode,
                "position_reference_id": reference,
            })),
        )
        .await
    }
    let path_for = |note: i64| format!("/api/collections/{source_id}/notes/{note}/move");

    let (status, _) = move_it(app.clone(), path_for(bid), target_id, "before", Some(yid)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        ordered_ids(app.clone(), target_id).await,
        vec![xid, bid, yid]
    );
    assert_eq!(ordered_ids(app.clone(), source_id).await, vec![aid, cid]);

    let (status, _) = move_it(app.clone(), path_for(aid), target_id, "start", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        ordered_ids(app.clone(), target_id).await,
        vec![aid, xid, bid, yid]
    );

    let (status, _) = move_it(app.clone(), path_for(cid), target_id, "after", Some(xid)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        ordered_ids(app.clone(), target_id).await,
        vec![aid, xid, cid, bid, yid]
    );
    assert!(ordered_ids(app.clone(), source_id).await.is_empty());

    // Source display orders compact to a contiguous 1..N.
    let (_, body) = call(
        app,
        "GET",
        &format!("/api/collections/{target_id}/notes"),
        None,
    )
    .await;
    let orders: Vec<i64> = body["notes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|note| note["display_order"].as_i64().unwrap())
        .collect();
    assert_eq!(orders, vec![1, 2, 3, 4, 5]);
}

#[tokio::test]
async fn move_rematches_tags_into_destination_scope() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Move Source D").await;
    let target = create_collection(app.clone(), "Move Target D").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );

    let note1 = create_note(app.clone(), source_id, json!({ "tags": ["Rare"] })).await;
    let note2 = create_note(app.clone(), source_id, json!({ "tags": ["Rare"] })).await;
    create_note(app.clone(), target_id, json!({ "tags": ["Rare"] })).await;

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!(
            "/api/collections/{source_id}/notes/{}/move",
            note1["id"].as_i64().unwrap()
        ),
        Some(json!({ "target_collection_id": target_id, "position_mode": "end" })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(body["note"]["tags"][0]["name"], json!("Rare"));

    let (_, tags) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{target_id}/tags"),
        None,
    )
    .await;
    assert_eq!(tags["tags"].as_array().unwrap().len(), 1);

    let (_, reread) = call(
        app.clone(),
        "GET",
        &format!(
            "/api/collections/{source_id}/notes/{}",
            note2["id"].as_i64().unwrap()
        ),
        None,
    )
    .await;
    assert_eq!(reread["note"]["tags"][0]["name"], json!("Rare"));
}

// --- bulk move --------------------------------------------------------------

#[tokio::test]
async fn bulk_move_keeps_the_given_order_and_compacts_the_source() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Bulk Move From").await;
    let target = create_collection(app.clone(), "Bulk Move To").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );

    let note_a = create_note(app.clone(), source_id, json!({ "notes": "A" })).await;
    let note_b = create_note(app.clone(), source_id, json!({ "notes": "B" })).await;
    let note_c = create_note(app.clone(), source_id, json!({ "notes": "C" })).await;
    let note_d = create_note(app.clone(), source_id, json!({ "notes": "D" })).await;
    let note_x = create_note(app.clone(), target_id, json!({ "notes": "X" })).await;
    let note_y = create_note(app.clone(), target_id, json!({ "notes": "Y" })).await;
    let (aid, bid, cid, did, xid, yid) = (
        note_a["id"].as_i64().unwrap(),
        note_b["id"].as_i64().unwrap(),
        note_c["id"].as_i64().unwrap(),
        note_d["id"].as_i64().unwrap(),
        note_x["id"].as_i64().unwrap(),
        note_y["id"].as_i64().unwrap(),
    );

    // D before A is ignored: the request's own order is what the group keeps.
    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{source_id}/notes/move"),
        Some(json!({
            "note_ids": [did, bid],
            "target_collection_id": target_id,
            "position_mode": "before",
            "position_reference_id": yid,
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    assert_eq!(
        body["notes"]
            .as_array()
            .unwrap()
            .iter()
            .map(|note| note["id"].as_i64().unwrap())
            .collect::<Vec<_>>(),
        vec![did, bid],
    );
    assert_eq!(
        ordered_ids(app.clone(), target_id).await,
        vec![xid, did, bid, yid]
    );
    assert_eq!(ordered_ids(app.clone(), source_id).await, vec![aid, cid]);

    // Orders stay contiguous on both sides.
    let (_, source_notes) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{source_id}/notes"),
        None,
    )
    .await;
    let source_orders: Vec<i64> = source_notes["notes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|note| note["display_order"].as_i64().unwrap())
        .collect();
    assert_eq!(source_orders, vec![1, 2]);
    let (_, target_notes) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{target_id}/notes"),
        None,
    )
    .await;
    let target_orders: Vec<i64> = target_notes["notes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|note| note["display_order"].as_i64().unwrap())
        .collect();
    assert_eq!(target_orders, vec![1, 2, 3, 4]);
}

#[tokio::test]
async fn bulk_move_start_and_end_splice_the_group_whole() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Bulk Splice From").await;
    let target = create_collection(app.clone(), "Bulk Splice To").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );
    let note_a = create_note(app.clone(), source_id, json!({})).await;
    let note_b = create_note(app.clone(), source_id, json!({})).await;
    let note_x = create_note(app.clone(), target_id, json!({})).await;
    let (aid, bid, xid) = (
        note_a["id"].as_i64().unwrap(),
        note_b["id"].as_i64().unwrap(),
        note_x["id"].as_i64().unwrap(),
    );

    let (status, _) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{source_id}/notes/move"),
        Some(json!({
            "note_ids": [bid, aid],
            "target_collection_id": target_id,
            "position_mode": "start",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        ordered_ids(app.clone(), target_id).await,
        vec![bid, aid, xid]
    );
}

#[tokio::test]
async fn bulk_move_rejects_the_whole_request_and_moves_nothing() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Bulk Reject From").await;
    let target = create_collection(app.clone(), "Bulk Reject To").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );
    let note_a = create_note(app.clone(), source_id, json!({})).await;
    let note_b = create_note(app.clone(), source_id, json!({})).await;
    let (aid, bid) = (
        note_a["id"].as_i64().unwrap(),
        note_b["id"].as_i64().unwrap(),
    );
    let path = format!("/api/collections/{source_id}/notes/move");

    // One bad id rejects the whole request: the good id must not move either.
    let (status, body) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [aid, 999999],
            "target_collection_id": target_id,
            "position_mode": "end",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body:?}");
    assert_eq!(ordered_ids(app.clone(), source_id).await, vec![aid, bid]);
    assert!(ordered_ids(app.clone(), target_id).await.is_empty());

    let (status, _) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [aid, bid],
            "target_collection_id": source_id,
            "position_mode": "end",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, _) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [aid],
            "target_collection_id": 999999,
            "position_mode": "end",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, _) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [aid],
            "target_collection_id": target_id,
            "position_mode": "middle",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, _) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [aid],
            "target_collection_id": target_id,
            "position_mode": "before",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, _) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [],
            "target_collection_id": target_id,
            "position_mode": "end",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    assert_eq!(ordered_ids(app.clone(), source_id).await, vec![aid, bid]);
    assert!(ordered_ids(app, target_id).await.is_empty());
}

#[tokio::test]
async fn bulk_move_reattaches_tags_and_keeps_them_per_note() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let source = create_collection(app.clone(), "Bulk Tags From").await;
    let target = create_collection(app.clone(), "Bulk Tags To").await;
    let (source_id, target_id) = (
        source["id"].as_i64().unwrap(),
        target["id"].as_i64().unwrap(),
    );
    let note_a = create_note(
        app.clone(),
        source_id,
        json!({ "tags": ["Rare", "Silver"] }),
    )
    .await;
    let note_b = create_note(app.clone(), source_id, json!({ "tags": ["Rare"] })).await;
    let (aid, bid) = (
        note_a["id"].as_i64().unwrap(),
        note_b["id"].as_i64().unwrap(),
    );

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{source_id}/notes/move"),
        Some(json!({
            "note_ids": [aid, bid],
            "target_collection_id": target_id,
            "position_mode": "end",
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    let moved = body["notes"].as_array().unwrap();
    assert_eq!(moved[0]["tags"].as_array().unwrap().len(), 2);
    assert_eq!(moved[1]["tags"][0]["name"], json!("Rare"));

    let (_, tags) = call(
        app,
        "GET",
        &format!("/api/collections/{target_id}/tags"),
        None,
    )
    .await;
    let names: Vec<String> = tags["tags"]
        .as_array()
        .unwrap()
        .iter()
        .map(|tag| tag["name"].as_str().unwrap().to_owned())
        .collect();
    assert_eq!(names, vec!["Rare", "Silver"]);
}

// --- bulk tag editing -------------------------------------------------------

async fn note_tag_names(app: Router, collection_id: i64, note_id: i64) -> Vec<String> {
    let (_, body) = call(
        app,
        "GET",
        &format!("/api/collections/{collection_id}/notes/{note_id}"),
        None,
    )
    .await;
    let mut names: Vec<String> = body["note"]["tags"]
        .as_array()
        .unwrap()
        .iter()
        .map(|tag| tag["name"].as_str().unwrap().to_owned())
        .collect();
    names.sort();
    names
}

#[tokio::test]
async fn bulk_tags_add_and_remove_keep_each_notes_scope() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Bulk Tags Edit").await;
    let id = collection["id"].as_i64().unwrap();
    let first = create_note(app.clone(), id, json!({ "tags": ["Hoard", "Silver"] })).await;
    let second = create_note(app.clone(), id, json!({ "tags": ["Hoard"] })).await;
    let third = create_note(app.clone(), id, json!({ "tags": ["For sale", "Hoard"] })).await;
    let (first_id, second_id, third_id) = (
        first["id"].as_i64().unwrap(),
        second["id"].as_i64().unwrap(),
        third["id"].as_i64().unwrap(),
    );

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/tags"),
        Some(json!({
            "note_ids": [second_id, first_id, third_id],
            "add": [" Hoard ", "Rare   Paper"],
            "remove": ["for sale"],
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");

    // The response follows note_ids, not the collection's own order, and each
    // note carries its Tags.
    let returned = body["notes"].as_array().unwrap();
    let returned_ids: Vec<i64> = returned
        .iter()
        .map(|note| note["id"].as_i64().unwrap())
        .collect();
    assert_eq!(returned_ids, vec![second_id, first_id, third_id]);
    let returned_names: Vec<String> = returned[0]["tags"]
        .as_array()
        .unwrap()
        .iter()
        .map(|tag| tag["name"].as_str().unwrap().to_owned())
        .collect();
    assert!(returned_names.contains(&"Hoard".to_owned()));
    assert!(returned_names.contains(&"Rare Paper".to_owned()));

    assert_eq!(
        note_tag_names(app.clone(), id, first_id).await,
        vec!["Hoard", "Rare Paper", "Silver"],
    );
    // Adding a Tag a note already carries is idempotent.
    assert_eq!(
        note_tag_names(app.clone(), id, second_id).await,
        vec!["Hoard", "Rare Paper"],
    );
    // Removal drops only the link, so the rest of the note's Tags survive.
    assert_eq!(
        note_tag_names(app, id, third_id).await,
        vec!["Hoard", "Rare Paper"],
    );
}

#[tokio::test]
async fn bulk_tags_remove_leaves_the_tag_on_unselected_notes() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Bulk Tags Selective Remove").await;
    let id = collection["id"].as_i64().unwrap();
    let first = create_note(app.clone(), id, json!({ "tags": ["Hoard"] })).await;
    let second = create_note(app.clone(), id, json!({ "tags": ["Hoard"] })).await;
    let third = create_note(app.clone(), id, json!({ "tags": ["Hoard"] })).await;
    let (first_id, second_id, third_id) = (
        first["id"].as_i64().unwrap(),
        second["id"].as_i64().unwrap(),
        third["id"].as_i64().unwrap(),
    );

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes/tags"),
        Some(json!({
            "note_ids": [second_id],
            "add": [],
            "remove": ["Hoard"],
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");

    assert!(note_tag_names(app.clone(), id, second_id).await.is_empty());
    assert_eq!(
        note_tag_names(app.clone(), id, first_id).await,
        vec!["Hoard"],
    );
    assert_eq!(note_tag_names(app, id, third_id).await, vec!["Hoard"]);
}

#[tokio::test]
async fn bulk_tags_find_or_create_stays_inside_the_collection() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let first_collection = create_collection(app.clone(), "Bulk Tags Scope One").await;
    let second_collection = create_collection(app.clone(), "Bulk Tags Scope Two").await;
    let (first_id, second_id) = (
        first_collection["id"].as_i64().unwrap(),
        second_collection["id"].as_i64().unwrap(),
    );
    create_note(app.clone(), first_id, json!({ "tags": ["Shared"] })).await;
    let second_note = create_note(app.clone(), second_id, json!({})).await;

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{second_id}/notes/tags"),
        Some(json!({
            "note_ids": [second_note["id"]],
            "add": ["Shared"],
            "remove": [],
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body:?}");

    let (_, first_tags) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{first_id}/tags"),
        None,
    )
    .await;
    let (_, second_tags) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{second_id}/tags"),
        None,
    )
    .await;
    assert_eq!(first_tags["tags"][0]["name"], json!("Shared"));
    assert_eq!(second_tags["tags"][0]["name"], json!("Shared"));
    assert_ne!(first_tags["tags"][0]["id"], second_tags["tags"][0]["id"]);
    assert_eq!(
        note_tag_names(app, second_id, second_note["id"].as_i64().unwrap()).await,
        vec!["Shared"],
    );
}

#[tokio::test]
async fn bulk_tags_rejects_the_whole_request_and_writes_nothing() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Bulk Tags Reject").await;
    let other = create_collection(app.clone(), "Bulk Tags Reject Other").await;
    let (id, other_id) = (
        collection["id"].as_i64().unwrap(),
        other["id"].as_i64().unwrap(),
    );
    let first = create_note(app.clone(), id, json!({ "tags": ["Hoard"] })).await;
    let second = create_note(app.clone(), id, json!({})).await;
    let foreign = create_note(app.clone(), other_id, json!({})).await;
    let (first_id, second_id, foreign_id) = (
        first["id"].as_i64().unwrap(),
        second["id"].as_i64().unwrap(),
        foreign["id"].as_i64().unwrap(),
    );
    let path = format!("/api/collections/{id}/notes/tags");

    for note_ids in [json!([first_id, 999999]), json!([first_id, foreign_id])] {
        let (status, body) = call(
            app.clone(),
            "POST",
            &path,
            Some(json!({ "note_ids": note_ids, "add": ["Rare"], "remove": [] })),
        )
        .await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{body:?}");
        assert_eq!(body, json!({ "error": "Note not found." }));
    }

    let (status, body) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [first_id, first_id],
            "add": ["Rare"],
            "remove": [],
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body:?}");

    let (status, body) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({
            "note_ids": [first_id],
            "add": ["Hoard"],
            "remove": ["  hoard  "],
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body:?}");

    let (status, body) = call(
        app.clone(),
        "POST",
        &path,
        Some(json!({ "note_ids": [first_id], "add": [], "remove": [] })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body:?}");

    // The rejected requests never created the new Tag or touched the notes.
    assert_eq!(
        note_tag_names(app.clone(), id, first_id).await,
        vec!["Hoard"],
    );
    assert!(note_tag_names(app.clone(), id, second_id).await.is_empty());
    let (_, tags) = call(app, "GET", &format!("/api/collections/{id}/tags"), None).await;
    assert_eq!(
        tags,
        json!({ "tags": [{ "id": tags["tags"][0]["id"], "name": "Hoard" }] })
    );
}

// --- bare mounts ------------------------------------------------------------

#[tokio::test]
async fn bare_notes_and_tags_resolve_the_first_collection() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let first = create_collection(app.clone(), "Bare First").await;
    create_collection(app.clone(), "Bare Second").await;
    let first_id = first["id"].as_i64().unwrap();
    create_note(
        app.clone(),
        first_id,
        json!({ "denomination": "7 Lei", "tags": ["bare"] }),
    )
    .await;

    let (status, body) = call(app.clone(), "GET", "/api/notes", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["notes"][0]["denomination"], json!("7 Lei"));

    let (status, body) = call(
        app.clone(),
        "POST",
        "/api/notes",
        Some(note_payload("9 Lei")),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body:?}");
    assert_eq!(body["note"]["collection_id"], json!(first_id));

    let (status, body) = call(app.clone(), "GET", "/api/tags", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["tags"][0]["name"], json!("bare"));

    let (status, _) = call(app.clone(), "GET", "/api/tags/suggestions", None).await;
    assert_eq!(status, StatusCode::OK);
}

#[tokio::test]
async fn all_scope_lists_every_collection_in_sidebar_order_with_tags() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let first = create_collection(app.clone(), "All First").await;
    let second = create_collection(app.clone(), "All Second").await;
    let first_id = first["id"].as_i64().unwrap();
    let second_id = second["id"].as_i64().unwrap();
    create_note(
        app.clone(),
        first_id,
        json!({ "denomination": "1 Lei", "tags": ["first"] }),
    )
    .await;
    create_note(
        app.clone(),
        second_id,
        json!({ "denomination": "2 Lei", "tags": ["second"] }),
    )
    .await;

    let (status, _) = call(
        app.clone(),
        "POST",
        "/api/collections/reorder",
        Some(json!({ "ids": [second_id, first_id] })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    let (status, body) = call(app.clone(), "GET", "/api/notes?scope=all", None).await;
    assert_eq!(status, StatusCode::OK, "{body:?}");
    let listed: Vec<&Value> = body["notes"].as_array().unwrap().iter().collect();
    assert_eq!(listed[0]["denomination"], json!("2 Lei"));
    assert_eq!(listed[1]["denomination"], json!("1 Lei"));
    assert_eq!(listed[0]["tags"][0]["name"], json!("second"));
    assert_eq!(listed[1]["tags"][0]["name"], json!("first"));

    let (status, projected) = call(
        app,
        "GET",
        "/api/notes?scope=all&fields=id,collection_id,denomination,tags",
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{projected:?}");
    let rows: Vec<&Value> = projected["notes"].as_array().unwrap().iter().collect();
    assert_eq!(rows.len(), 2);
    assert_eq!(rows[0]["collection_id"], json!(second_id));
    assert_eq!(rows[0]["tags"][0]["name"], json!("second"));
    let mut keys: Vec<&str> = rows[0]
        .as_object()
        .unwrap()
        .keys()
        .map(String::as_str)
        .collect();
    keys.sort_unstable();
    assert_eq!(keys, vec!["collection_id", "denomination", "id", "tags"]);
}

#[tokio::test]
async fn all_scope_rejects_scoped_paths_and_unknown_scopes() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let (status, body) = call(app.clone(), "GET", "/api/notes?scope=all", None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, json!({ "notes": [] }));

    let collection = create_collection(app.clone(), "Scoped All").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "GET",
        &format!("/api/collections/{id}/notes?scope=all"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body,
        json!({ "error": "The all notes scope is only available on /api/notes." })
    );

    let (status, body) = call(app, "GET", "/api/notes?scope=mine", None).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body, json!({ "error": "Unknown notes scope." }));
}

#[tokio::test]
async fn reorder_route_wins_over_note_id_on_both_mounts() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Reorder Precedence").await;
    let id = collection["id"].as_i64().unwrap();
    let first = create_note(app.clone(), id, json!({})).await;
    let second = create_note(app.clone(), id, json!({})).await;

    for path in [
        format!("/api/collections/{id}/notes/reorder"),
        "/api/notes/reorder".to_owned(),
    ] {
        let (status, body) = call(
            app.clone(),
            "POST",
            &path,
            Some(json!({ "ids": [second["id"], first["id"]] })),
        )
        .await;
        assert_eq!(status, StatusCode::OK, "{path}: {body:?}");
    }
}

// --- payload normalization through the API ----------------------------------

#[tokio::test]
async fn denomination_and_issue_date_normalize_on_create() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Normalization").await;
    let id = collection["id"].as_i64().unwrap();

    let created = create_note(
        app.clone(),
        id,
        json!({ "denomination": "1000 Lei", "issue_date": "1/1/1991" }),
    )
    .await;
    assert_eq!(created["denomination"], json!("1,000 Lei"));
    assert_eq!(created["issue_date"], json!("01/01/1991"));
}

#[tokio::test]
async fn scraped_data_object_round_trips() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Scraped Round Trip").await;
    let id = collection["id"].as_i64().unwrap();

    let created = create_note(
        app.clone(),
        id,
        json!({ "scraped_data": { "grade": "65", "images": [] } }),
    )
    .await;
    assert_eq!(
        created["scraped_data"],
        json!({ "grade": "65", "images": [] })
    );
}

// --- multipart ----------------------------------------------------------------

#[tokio::test]
async fn multipart_create_uploads_an_image_and_collects_repeated_tags() {
    let (dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Multipart Create").await;
    let id = collection["id"].as_i64().unwrap();
    let bytes = png_bytes(100, 80);

    let boundary = "multipartcreate";
    let mut body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("tags", None, b"paper", "text/plain"),
            ("image_front_full", Some("front.png"), &bytes, "image/png"),
        ],
    );
    // A second `tags` field, exactly like the UI's FormData append loop.
    body.splice(
        body.len() - format!("--{boundary}--\r\n").len()..,
        Vec::new(),
    );
    body.extend_from_slice(
        format!("--{boundary}\r\nContent-Disposition: form-data; name=\"tags\"\r\nContent-Type: text/plain\r\n\r\nold\r\n").as_bytes(),
    );
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());

    let (status, created) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    let note_id = created["note"]["id"].as_i64().unwrap();
    assert_eq!(created["note"]["images"][0]["origin"], json!("uploaded"));
    assert_eq!(
        created["note"]["images"][0]["localPath"],
        json!(format!("/api/images/notes/{note_id}/front-full.webp")),
    );
    let mut tags: Vec<String> = created["note"]["tags"]
        .as_array()
        .unwrap()
        .iter()
        .map(|tag| tag["name"].as_str().unwrap().to_owned())
        .collect();
    tags.sort();
    assert_eq!(tags, vec!["old", "paper"]);
    assert!(dir
        .path()
        .join("images")
        .join("notes")
        .join(note_id.to_string())
        .join("front-full.webp")
        .is_file());
}

#[tokio::test]
async fn multipart_create_reads_owned_false_from_the_form_text() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Multipart Owned").await;
    let id = collection["id"].as_i64().unwrap();
    let bytes = png_bytes(20, 20);

    let boundary = "multipartowned";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("owned", None, b"false", "text/plain"),
            ("image_front_full", Some("front.png"), &bytes, "image/png"),
        ],
    );
    let (status, created) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    assert_eq!(created["note"]["owned"], json!(false));
}

#[tokio::test]
async fn multipart_create_ignores_non_image_mime_types() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Multipart Mime").await;
    let id = collection["id"].as_i64().unwrap();

    let boundary = "multipartmime";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            (
                "image_front_full",
                Some("note.txt"),
                b"not an image",
                "text/plain",
            ),
        ],
    );
    let (status, created) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    assert_eq!(created["note"]["images"], json!([]));
}

#[tokio::test]
async fn update_delete_flag_removes_the_image_and_prunes_the_dir() {
    let (dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Delete Flag").await;
    let id = collection["id"].as_i64().unwrap();
    let bytes = png_bytes(100, 80);

    let boundary = "deleteflagcreate";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("image_front_full", Some("front.png"), &bytes, "image/png"),
        ],
    );
    let (status, created) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    let note_id = created["note"]["id"].as_i64().unwrap();

    let (status, updated) = call(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        Some(json!({ "denomination": "5 Lei", "delete_image_front_full": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{updated:?}");
    assert_eq!(updated["note"]["images"], json!([]));
    assert!(
        !dir.path()
            .join("images")
            .join("notes")
            .join(note_id.to_string())
            .exists(),
        "stale note dir pruned"
    );
}

#[tokio::test]
async fn update_url_download_yields_to_delete_flags_and_uploads() {
    // Locks the pass order of `build_next_images`: an invalid URL never
    // reaches the downloader when the slot was deleted or uploaded. Without
    // the guards, the `ftp:` URL would fail with a 400 instead.
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "URL Precedence").await;
    let id = collection["id"].as_i64().unwrap();

    let (status, created) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        Some(json!({ "denomination": "5 Lei" })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    let note_id = created["note"]["id"].as_i64().unwrap();

    let boundary = "urlprecedencedelete";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("delete_image_front_full", None, b"true", "text/plain"),
            (
                "image_front_full_url",
                None,
                b"ftp://example.com/a.jpg",
                "text/plain",
            ),
        ],
    );
    let (status, updated) = call_multipart(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{updated:?}");
    assert_eq!(updated["note"]["images"], json!([]));

    let bytes = png_bytes(100, 80);
    let boundary = "urlprecedenceupload";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("image_front_full", Some("front.png"), &bytes, "image/png"),
            (
                "image_front_full_url",
                None,
                b"ftp://example.com/a.jpg",
                "text/plain",
            ),
        ],
    );
    let (status, updated) = call_multipart(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{updated:?}");
    let images = updated["note"]["images"].as_array().unwrap();
    assert_eq!(images.len(), 1);
    assert_eq!(images[0]["origin"], json!("uploaded"));
}

#[tokio::test]
async fn update_generate_flag_builds_a_thumbnail_from_the_full_image() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Generate Flag").await;
    let id = collection["id"].as_i64().unwrap();
    let bytes = png_bytes(1200, 800);

    let boundary = "generateflagcreate";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("image_front_full", Some("front.png"), &bytes, "image/png"),
        ],
    );
    let (status, created) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    let note_id = created["note"]["id"].as_i64().unwrap();

    let (status, updated) = call(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        Some(json!({ "denomination": "5 Lei", "generate_image_front_thumbnail_from_full": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{updated:?}");
    let images = updated["note"]["images"].as_array().unwrap();
    assert_eq!(images.len(), 2);
    assert!(images.iter().any(
        |image| image["variant"] == json!("thumbnail") && image["origin"] == json!("generated")
    ));
}

#[tokio::test]
async fn update_generate_flag_replaces_an_existing_thumbnail_on_disk() {
    // Regression: the generated file was written into the slot, then the
    // stale record for that slot (same basename, e.g. `front-thumbnail.webp`)
    // was cleaned up and deleted the freshly written file. The note kept a
    // `localPath` that no longer existed, so the editor said "Image
    // unavailable" after saving with Generate thumbnail checked.
    let (dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Generate Over Existing").await;
    let id = collection["id"].as_i64().unwrap();
    let full = png_bytes(1200, 800);
    let old_thumbnail = png_bytes(300, 200);

    let boundary = "generateoverexisting";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("image_front_full", Some("front.png"), &full, "image/png"),
            (
                "image_front_thumbnail",
                Some("front-thumb.png"),
                &old_thumbnail,
                "image/png",
            ),
        ],
    );
    let (status, created) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{created:?}");
    let note_id = created["note"]["id"].as_i64().unwrap();
    let note_dir = dir
        .path()
        .join("images")
        .join("notes")
        .join(note_id.to_string());
    assert!(note_dir.join("front-thumbnail.webp").is_file());

    let (status, updated) = call(
        app.clone(),
        "PUT",
        &format!("/api/collections/{id}/notes/{note_id}"),
        Some(json!({ "denomination": "5 Lei", "generate_image_front_thumbnail_from_full": true })),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{updated:?}");
    let images = updated["note"]["images"].as_array().unwrap();
    let thumbnail = images
        .iter()
        .find(|image| image["variant"] == json!("thumbnail"))
        .expect("thumbnail record survives");
    assert_eq!(thumbnail["origin"], json!("generated"));
    let local_path = thumbnail["localPath"].as_str().unwrap();
    assert_eq!(
        local_path,
        format!("/api/images/notes/{note_id}/front-thumbnail.webp")
    );
    let file_name = local_path.rsplit('/').next().unwrap();
    assert!(
        note_dir.join(file_name).is_file(),
        "generated thumbnail file {local_path} was deleted by stale cleanup"
    );
    let stored = std::fs::read(note_dir.join(file_name)).expect("thumbnail file reads");
    let decoded = image::load_from_memory(&stored).expect("thumbnail decodes");
    assert_eq!(
        decoded.width(),
        editor_server_rust::images::THUMBNAIL_MAX_WIDTH,
        "thumbnail comes from the full scan, not the old thumbnail"
    );
}

#[tokio::test]
async fn image_url_validation_rejects_before_any_download() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Image URL").await;
    let id = collection["id"].as_i64().unwrap();

    for (url, message) in [
        (
            "ftp://example.com/a.jpg",
            "Only HTTP(S) image URLs are accepted.",
        ),
        ("not a url", "Invalid image URL."),
    ] {
        let boundary = "imageurl";
        let body = multipart_body(
            boundary,
            vec![
                ("denomination", None, b"5 Lei", "text/plain"),
                ("image_front_full_url", None, url.as_bytes(), "text/plain"),
            ],
        );
        let (status, failed) = call_multipart(
            app.clone(),
            "POST",
            &format!("/api/collections/{id}/notes"),
            body,
            boundary,
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{url}: {failed:?}");
        assert_eq!(failed, json!({ "error": message }));
    }
}

#[tokio::test]
async fn notes_accept_two_large_images_above_old_10mib_cap() {
    // Regression: pasting front+back photos (~12 MiB total, each under the
    // 15 MB per-file cap) exceeded the old 10 MiB global `RequestBodyLimitLayer`,
    // which surfaced through Vite as ECONNABORTED / `Failed to fetch`.
    // The notes routes get their own large body cap so the handler answers
    // 201 instead of 413.
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Large Paste").await;
    let id = collection["id"].as_i64().unwrap();
    let front = vec![0x89u8; 6 * 1024 * 1024];
    let back = vec![0x89u8; 6 * 1024 * 1024];
    let boundary = "largepasteboundary";
    let body = multipart_body(
        boundary,
        vec![
            ("denomination", None, b"5 Lei", "text/plain"),
            ("image_front_full", Some("front.png"), &front, "image/png"),
            ("image_back_full", Some("back.png"), &back, "image/png"),
        ],
    );
    // Browsers send Content-Length, which is what lets the small cap
    // short-circuit with 413.
    let request = Request::builder()
        .method("POST")
        .uri(format!("/api/collections/{id}/notes"))
        .header(
            "content-type",
            format!("multipart/form-data; boundary={boundary}"),
        )
        .header("content-length", body.len())
        .body(Body::from(body))
        .expect("request builds");
    let response = app.oneshot(request).await.expect("service answers");
    let status = response.status();
    let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    assert_ne!(
        status,
        StatusCode::PAYLOAD_TOO_LARGE,
        "{}",
        String::from_utf8_lossy(&raw)
    );
    assert_eq!(
        status,
        StatusCode::CREATED,
        "{}",
        String::from_utf8_lossy(&raw)
    );
}

#[tokio::test]
async fn bare_note_routes_explain_a_missing_collection() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    for path in ["/api/notes", "/api/tags"] {
        let (status, body) = call(app.clone(), "GET", path, None).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body, json!({ "error": "No collections available." }));
    }
}

#[tokio::test]
async fn note_bodies_reject_invalid_json_and_empty_payloads() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Body Edges").await;
    let collection_id = collection["id"].as_i64().unwrap();

    for (body, expected) in [
        (b"not json".to_vec(), "expected"),
        (b"[]".to_vec(), "Denomination is required."),
    ] {
        let request = Request::builder()
            .method("POST")
            .uri(format!("/api/collections/{collection_id}/notes"))
            .header("content-type", "application/json")
            .body(Body::from(body))
            .expect("request");
        let response = app.clone().oneshot(request).await.expect("service");
        assert_eq!(response.status(), StatusCode::BAD_REQUEST);
        let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .expect("body");
        let parsed: Value = serde_json::from_slice(&raw).expect("json");
        let message = parsed["error"].as_str().unwrap_or("");
        assert!(message.contains(expected), "{parsed:?}");
    }

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{collection_id}/notes"),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body, json!({ "error": "Denomination is required." }));
}

#[tokio::test]
async fn bulk_routes_reject_malformed_lists_and_targets() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Bulk Edges").await;
    let collection_id = collection["id"].as_i64().unwrap();
    let other = create_collection(app.clone(), "Bulk Target").await;
    let other_id = other["id"].as_i64().unwrap();
    let note = create_note(app.clone(), collection_id, json!({})).await;
    let note_id = note["id"].as_i64().unwrap();

    let (status, body) = call(
        app.clone(),
        "POST",
        &format!("/api/collections/{collection_id}/notes/reorder"),
        Some(json!({ "ids": [note_id, {"bad": 1}] })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(
        body,
        json!({ "error": "Reorder request must include every note exactly once." })
    );

    for body in [
        json!({ "target_collection_id": 0, "position_mode": "end" }),
        json!({ "target_collection_id": other_id, "position_mode": "middle" }),
    ] {
        let (status, _) = call(
            app.clone(),
            "POST",
            &format!("/api/collections/{collection_id}/notes/{note_id}/move"),
            Some(body),
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    let move_target = json!({
        "target_collection_id": other_id,
        "position_mode": "end",
    });
    for payload in [
        json!({ "position_mode": "end" }),
        json!({ "target_collection_id": collection_id, "position_mode": "end" }),
    ] {
        let (status, _) = call(
            app.clone(),
            "POST",
            &format!("/api/collections/{collection_id}/notes/move"),
            Some(payload),
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    let mut missing = move_target.clone();
    missing["note_ids"] = json!(null);
    for payload in [
        missing,
        json!({
            "target_collection_id": other_id,
            "position_mode": "end",
            "note_ids": []
        }),
        json!({
            "target_collection_id": other_id,
            "position_mode": "end",
            "note_ids": ["bad"]
        }),
    ] {
        let (status, _) = call(
            app.clone(),
            "POST",
            &format!("/api/collections/{collection_id}/notes/move"),
            Some(payload),
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    let tags_path = format!("/api/collections/{collection_id}/notes/tags");
    for payload in [
        json!({ "note_ids": [note_id], "add": [] }),
        json!({ "note_ids": [], "add": ["x"] }),
        json!({ "note_ids": [note_id, note_id], "add": ["x"] }),
        json!({ "note_ids": ["bad"], "add": ["x"] }),
        json!({ "note_ids": [note_id], "add": ["x"], "remove": ["X"] }),
    ] {
        let (status, _) = call(app.clone(), "POST", &tags_path, Some(payload)).await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    for payload in [
        json!({ "note_ids": [note_id] }),
        json!({ "note_ids": [], "owned": true }),
        json!({ "note_ids": [note_id, note_id], "owned": true }),
        json!({ "note_ids": ["bad"], "owned": true }),
        json!({ "note_ids": [note_id], "owned": "nope" }),
    ] {
        let (status, _) = call(
            app.clone(),
            "POST",
            &format!("/api/collections/{collection_id}/notes/ownership"),
            Some(payload),
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    let (status, body) = call(app.clone(), "GET", "/api/notes/abc/siblings", None).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body, json!({ "error": "A valid note ID is required." }));
    let (status, body) = call(app.clone(), "GET", "/api/notes/9999/siblings", None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({ "error": "Note not found." }));

    let (status, _) = call(app.clone(), "GET", "/api/notes/abc", None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    let (status, _) = call(app, "DELETE", "/api/notes/9999", None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn multipart_bodies_skip_unnamed_fields_and_report_broken_framing() {
    let (_dir, state) = fresh_state();
    let app = create_app(state);
    let collection = create_collection(app.clone(), "Multipart Edges").await;
    let collection_id = collection["id"].as_i64().unwrap();

    let boundary = "edge-boundary";
    let body = multipart_body(
        boundary,
        vec![
            ("", None, b"ignored".as_slice(), "text/plain"),
            ("denomination", None, b"5 Lei".as_slice(), "text/plain"),
        ],
    );
    let (status, response) = call_multipart(
        app.clone(),
        "POST",
        &format!("/api/collections/{collection_id}/notes"),
        body,
        boundary,
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{response:?}");

    let broken = b"not a multipart body".to_vec();
    let (status, _) = call_multipart(
        app,
        "POST",
        &format!("/api/collections/{collection_id}/notes"),
        broken,
        boundary,
    )
    .await;
    assert!(
        status.is_server_error() || status == StatusCode::BAD_REQUEST,
        "{status}"
    );
}
