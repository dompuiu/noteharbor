//! The HTTP layer: request parsing, existence pre-checks, JSON responses, and
//! the three routers merged into the app.

use axum::{
    extract::{Path, State},
    response::Response,
    routing::{get, post, put},
    Json, Router,
};
use serde_json::{json, Value};

use super::{
    categories::{
        create_category, delete_category, get_category, list_categories, rename_category,
    },
    model::{
        create_showcase, delete_showcase, get_showcase, list_showcases, rename_showcase,
        reorder_showcases, route_name, showcase_exists,
    },
    nodes::{
        add_showcase_node, delete_showcase_node, duplicate_node, get_node, get_node_row, get_tree,
        move_showcase_node, reorder_showcase_nodes, update_showcase_node, AddNodeResult,
    },
};
use crate::{
    db, js_number,
    routes::{bad_request, created, not_found, ok},
    AppState,
};

fn body_or_empty(body: Option<Json<Value>>) -> Value {
    body.map(|Json(value)| value).unwrap_or(Value::Null)
}

/// `parseId` for route params: `Number()` coercion, positive integers only.
fn parse_id(raw: &str) -> Option<i64> {
    js_number(&Value::String(raw.to_owned())).filter(|id| *id > 0)
}

/// Caught-style database failure: any error answers 400 with the message.
fn db_failure(error: crate::error::AppError) -> Response {
    match error {
        crate::error::AppError::DatabaseUnavailable => bad_request("Database unavailable."),
        crate::error::AppError::Http { message, .. } => bad_request(&message),
    }
}

async fn list_showcases_handler(
    State(state): State<AppState>,
) -> Result<Response, crate::error::AppError> {
    let showcases = db::with_conn(&state.pool, |conn| list_showcases(conn)).await?;
    Ok(ok(json!({ "showcases": showcases })))
}

async fn create_showcase_handler(
    State(state): State<AppState>,
    body: Option<Json<Value>>,
) -> Response {
    let payload = body_or_empty(body);
    let name = route_name(payload.get("name"));
    match db::with_conn(&state.pool, move |conn| create_showcase(conn, &name)).await {
        Ok(showcase) => created(json!({ "showcase": showcase })),
        Err(error) => db_failure(error),
    }
}

async fn reorder_showcases_handler(
    State(state): State<AppState>,
    body: Option<Json<Value>>,
) -> Response {
    const REQUIRED: &str = "A full ordered list of showcase IDs is required.";
    const PERMUTATION: &str = "Reorder request must include every showcase exactly once.";
    let payload = body_or_empty(body);
    let Some(array) = payload.get("ids").and_then(Value::as_array) else {
        return bad_request(REQUIRED);
    };
    let mut ids = Vec::with_capacity(array.len());
    for item in array {
        match js_number(item) {
            Some(id) => ids.push(id),
            None => return bad_request(PERMUTATION),
        }
    }
    match db::with_conn(&state.pool, move |conn| reorder_showcases(conn, &ids)).await {
        Ok(showcases) => ok(json!({ "showcases": showcases })),
        Err(error) => db_failure(error),
    }
}

async fn rename_showcase_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("A valid showcase ID is required.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_showcase(conn, id)).await {
        Ok(showcase) => showcase.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Showcase not found.");
    }
    let payload = body_or_empty(body);
    let name = route_name(payload.get("name"));
    if name.is_empty() {
        return bad_request("Showcase name is required.");
    }
    match db::with_conn(&state.pool, move |conn| rename_showcase(conn, id, &name)).await {
        Ok(showcase) => ok(json!({ "showcase": showcase })),
        Err(error) => db_failure(error),
    }
}

async fn delete_showcase_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("A valid showcase ID is required.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_showcase(conn, id)).await {
        Ok(showcase) => showcase.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Showcase not found.");
    }
    match db::with_conn(&state.pool, move |conn| delete_showcase(conn, id)).await {
        Ok(()) => ok(json!({ "success": true })),
        Err(error) => db_failure(error),
    }
}

async fn get_tree_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
) -> Result<Response, crate::error::AppError> {
    let Some(id) = parse_id(&raw_id) else {
        return Ok(bad_request("Showcase id must be a positive integer."));
    };
    let exists = db::with_conn(&state.pool, move |conn| get_showcase(conn, id))
        .await?
        .is_some();
    if !exists {
        return Ok(not_found("Showcase not found."));
    }
    let nodes = db::with_conn(&state.pool, move |conn| get_tree(conn, id)).await?;
    Ok(ok(json!({ "showcase_id": id, "nodes": nodes })))
}

async fn add_node_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("Showcase id must be a positive integer.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_showcase(conn, id)).await {
        Ok(showcase) => showcase.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Showcase not found.");
    }
    let payload = body_or_empty(body);
    // An empty body has no `type`: the dispatch answers `Unsupported node
    // type: .` exactly like Node.
    let payload = if payload.is_null() {
        json!({})
    } else {
        payload
    };
    match db::with_conn(&state.pool, move |conn| {
        add_showcase_node(conn, id, &payload)
    })
    .await
    {
        Ok(AddNodeResult::Single(node)) => created(json!({ "node": node })),
        Ok(AddNodeResult::Batch(nodes)) => created(json!({ "nodes": nodes })),
        Err(error) => db_failure(error),
    }
}

async fn reorder_nodes_handler(
    State(state): State<AppState>,
    body: Option<Json<Value>>,
) -> Response {
    const REQUIRED: &str = "A full ordered list of child node IDs is required.";
    const PERMUTATION: &str = "Reorder request must include every child exactly once.";
    let payload = body_or_empty(body);
    let Some(showcase_id) = payload.get("showcase_id").and_then(js_number) else {
        return bad_request("A valid showcase ID is required.");
    };
    if showcase_id <= 0 {
        return bad_request("A valid showcase ID is required.");
    }
    // Only the canonical `parent_node_id` key counts; `parent_id`/`ids`
    // aliases are not the contract and fail the shape check below. A
    // non-null, non-numeric parent answers the parent message; `None` means
    // null/missing (top level).
    let parent_node_id = match payload.get("parent_node_id") {
        None | Some(Value::Null) => None,
        Some(value) => match js_number(value) {
            Some(id) => Some(id),
            None => {
                return bad_request("A valid parent node is required.");
            }
        },
    };
    let Some(array) = payload.get("node_ids").and_then(Value::as_array) else {
        return bad_request(REQUIRED);
    };
    let mut ordered = Vec::with_capacity(array.len());
    for item in array {
        match js_number(item) {
            Some(id) => ordered.push(id),
            None => return bad_request(PERMUTATION),
        }
    }
    match db::with_conn(&state.pool, move |conn| {
        reorder_showcase_nodes(conn, showcase_id, parent_node_id, &ordered)
    })
    .await
    {
        Ok(nodes) => ok(json!({ "nodes": nodes })),
        Err(error) => db_failure(error),
    }
}

async fn update_node_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("Node id must be a positive integer.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_node(conn, id)).await {
        Ok(node) => node.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Node not found.");
    }
    let payload = body_or_empty(body);
    let payload = if payload.is_null() {
        json!({})
    } else {
        payload
    };
    match db::with_conn(&state.pool, move |conn| {
        update_showcase_node(conn, id, &payload)
    })
    .await
    {
        Ok(node) => ok(json!({ "node": node })),
        Err(error) => db_failure(error),
    }
}

/// `PUT /api/nodes/:id/move` — one atomic reparent plus insertion position.
async fn move_node_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("Node id must be a positive integer.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_node_row(conn, id)).await {
        Ok(node) => node.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Node not found.");
    }
    let payload = body_or_empty(body);
    let payload = if payload.is_null() {
        json!({})
    } else {
        payload
    };
    match db::with_conn(&state.pool, move |conn| {
        move_showcase_node(conn, id, &payload)
    })
    .await
    {
        Ok(node) => ok(json!({ "node": node })),
        Err(error) => db_failure(error),
    }
}

async fn duplicate_node_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = parse_id(&raw_id) else {
        return bad_request("Node id must be a positive integer.");
    };
    let payload = body_or_empty(body);
    let Some(target_showcase_id) = payload
        .get("showcase_id")
        .and_then(js_number)
        .filter(|id| *id > 0)
    else {
        return bad_request("A valid showcase ID is required.");
    };
    let parent_id = match payload.get("parent_id") {
        None => None,
        Some(value) if value.is_null() => None,
        Some(value) => match js_number(value).filter(|id| *id > 0) {
            Some(parent_id) => Some(parent_id),
            None => return bad_request("A valid parent node is required."),
        },
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_node_row(conn, id)).await {
        Ok(node) => node.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Node not found.");
    }
    let target_exists = match db::with_conn(&state.pool, move |conn| {
        showcase_exists(conn, target_showcase_id)
    })
    .await
    {
        Ok(exists) => exists,
        Err(error) => return db_failure(error),
    };
    if !target_exists {
        return not_found("Showcase not found.");
    }
    match db::with_conn(&state.pool, move |conn| {
        duplicate_node(conn, id, target_showcase_id, parent_id)
    })
    .await
    {
        Ok(node) => created(json!({ "node": node })),
        Err(error) => db_failure(error),
    }
}

async fn delete_node_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
) -> Result<Response, crate::error::AppError> {
    let Some(id) = parse_id(&raw_id) else {
        return Ok(bad_request("Node id must be a positive integer."));
    };
    let exists = db::with_conn(&state.pool, move |conn| get_node(conn, id))
        .await?
        .is_some();
    if !exists {
        return Ok(not_found("Node not found."));
    }
    // The subtree cascades; the label stays in the pool.
    db::with_conn(&state.pool, move |conn| delete_showcase_node(conn, id)).await?;
    Ok(ok(json!({ "success": true })))
}

async fn list_categories_handler(
    State(state): State<AppState>,
) -> Result<Response, crate::error::AppError> {
    let categories = db::with_conn(&state.pool, |conn| list_categories(conn)).await?;
    Ok(ok(json!({ "categories": categories })))
}

async fn create_category_handler(
    State(state): State<AppState>,
    body: Option<Json<Value>>,
) -> Response {
    let payload = body_or_empty(body);
    let name = route_name(payload.get("name"));
    if name.is_empty() {
        return bad_request("Category name is required.");
    }
    match db::with_conn(&state.pool, move |conn| create_category(conn, &name)).await {
        Ok(category) => created(json!({ "category": category })),
        Err(error) => db_failure(error),
    }
}

async fn rename_category_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
    body: Option<Json<Value>>,
) -> Response {
    let Some(id) = js_number(&Value::String(raw_id)).filter(|value| *value > 0) else {
        return bad_request("Category id must be a positive integer.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_category(conn, id)).await {
        Ok(category) => category.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Category not found.");
    }
    let payload = body_or_empty(body);
    let name = route_name(payload.get("name"));
    if name.is_empty() {
        return bad_request("Category name is required.");
    }
    match db::with_conn(&state.pool, move |conn| rename_category(conn, id, &name)).await {
        Ok(category) => ok(json!({ "category": category })),
        Err(error) => db_failure(error),
    }
}

async fn delete_category_handler(
    State(state): State<AppState>,
    Path(raw_id): Path<String>,
) -> Response {
    let Some(id) = js_number(&Value::String(raw_id)).filter(|value| *value > 0) else {
        return bad_request("Category id must be a positive integer.");
    };
    let exists = match db::with_conn(&state.pool, move |conn| get_category(conn, id)).await {
        Ok(category) => category.is_some(),
        Err(error) => return db_failure(error),
    };
    if !exists {
        return not_found("Category not found.");
    }
    match db::with_conn(&state.pool, move |conn| delete_category(conn, id)).await {
        Ok(()) => ok(json!({ "success": true })),
        // The row can vanish between the existence check and the delete.
        Err(crate::error::AppError::Http { message, .. }) if message == "Category not found." => {
            not_found("Category not found.")
        }
        Err(error) => db_failure(error),
    }
}

pub fn showcases_router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/showcases",
            get(list_showcases_handler).post(create_showcase_handler),
        )
        // `/order` sits before `/:showcaseId` so the literal wins.
        .route("/api/showcases/order", put(reorder_showcases_handler))
        .route(
            "/api/showcases/{showcaseId}",
            put(rename_showcase_handler).delete(delete_showcase_handler),
        )
        .route("/api/showcases/{id}/tree", get(get_tree_handler))
        .route("/api/showcases/{id}/nodes", post(add_node_handler))
}

pub fn nodes_router() -> Router<AppState> {
    Router::new()
        // `/order` sits before `/:id` so the literal wins.
        .route("/api/nodes/order", put(reorder_nodes_handler))
        .route(
            "/api/nodes/{id}",
            put(update_node_handler).delete(delete_node_handler),
        )
        .route("/api/nodes/{id}/move", put(move_node_handler))
        .route("/api/nodes/{id}/duplicate", post(duplicate_node_handler))
}

pub fn categories_router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/categories",
            get(list_categories_handler).post(create_category_handler),
        )
        .route(
            "/api/categories/{id}",
            put(rename_category_handler).delete(delete_category_handler),
        )
}
