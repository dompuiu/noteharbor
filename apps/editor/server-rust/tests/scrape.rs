use axum::{
    body::Body,
    http::{Request, StatusCode},
    Router,
};
use tower::ServiceExt;

use editor_server_rust::{create_app, db, AppState, DbPool};

// The tests below mutate `NOTE_HARBOR_BROWSER_CDP_URL` and proxy env vars; keep
// them from overlapping because the server reads those globals per request.
static ENV_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

async fn env_lock() -> tokio::sync::MutexGuard<'static, ()> {
    ENV_LOCK.lock().await
}

// Port of the server half of the former Node `scrape.test.js`: only paths
// that answer before any browser is touched (no live browser here either).
fn test_state() -> (tempfile::TempDir, AppState) {
    let dir = tempfile::tempdir().expect("tempdir");
    let pool: DbPool = db::open_pool(&dir.path().join("banknotes.db")).expect("pool opens");
    let state = AppState::test(pool, dir.path().to_path_buf());
    (dir, state)
}

async fn post_preview(app: Router, body: serde_json::Value) -> (StatusCode, serde_json::Value) {
    let request = Request::builder()
        .method("POST")
        .uri("/api/scrape/preview")
        .header("content-type", "application/json")
        .body(Body::from(
            serde_json::to_vec(&body).expect("body serializes"),
        ))
        .expect("request builds");
    let response = app.oneshot(request).await.expect("service answers");
    let status = response.status();
    let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let parsed: serde_json::Value = serde_json::from_slice(&raw).expect("body is JSON");
    (status, parsed)
}

#[tokio::test]
async fn preview_without_url_answers_400() {
    let (_dir, state) = test_state();
    let (status, body) = post_preview(create_app(state), serde_json::json!({ "url": "   " })).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(
        body["error"]
            .as_str()
            .unwrap_or("")
            .contains("A URL is required."),
        "unexpected body: {body}"
    );
}

#[tokio::test]
async fn preview_for_unsupported_site_answers_400_without_touching_browser() {
    let (_dir, state) = test_state();
    let (status, body) = post_preview(
        create_app(state),
        serde_json::json!({ "url": "https://example.com/cert/1" }),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(
        body["error"]
            .as_str()
            .unwrap_or("")
            .contains("No scraper is implemented"),
        "unexpected body: {body}"
    );
}

async fn get_json(app: Router, path: &str) -> (StatusCode, serde_json::Value) {
    let request = Request::builder()
        .method("GET")
        .uri(path)
        .body(Body::from(()))
        .expect("request builds");
    let response = app.oneshot(request).await.expect("service answers");
    let status = response.status();
    let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let parsed: serde_json::Value = serde_json::from_slice(&raw).expect("body is JSON");
    (status, parsed)
}

#[tokio::test]
async fn browser_status_reports_the_launcher_shape() {
    let _env = env_lock().await;
    let (_dir, state) = test_state();
    let (status, body) = get_json(create_app(state), "/api/scrape/browser/status").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["supported"], serde_json::json!(true));
    assert_eq!(body["launching"], serde_json::json!(false));
    assert_eq!(body["error"], serde_json::Value::Null);
    assert!(body["available"].is_boolean());
}

#[tokio::test]
async fn open_browser_answers_available_when_cdp_is_up() {
    use std::io::{Read, Write};
    use std::net::TcpListener;

    let _env = env_lock().await;
    std::env::set_var("NO_PROXY", "127.0.0.1,localhost");
    std::env::set_var("no_proxy", "127.0.0.1,localhost");
    let listener = TcpListener::bind(("127.0.0.1", 0)).expect("test port binds");
    let address = listener.local_addr().expect("test address");
    let handle = std::thread::spawn(move || {
        if let Ok((mut stream, _)) = listener.accept() {
            let mut buffer = [0_u8; 1024];
            let _ = stream.read(&mut buffer);
            let body = r#"{"Browser":"Chrome/1"}"#;
            let response = format!(
                "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = stream.write_all(response.as_bytes());
        }
    });
    std::env::set_var("NOTE_HARBOR_BROWSER_CDP_URL", format!("http://{address}"));
    let request = Request::builder()
        .method("POST")
        .uri("/api/scrape/browser/open")
        .body(Body::from(()))
        .expect("request builds");
    let (_dir, state) = test_state();
    let response = create_app(state)
        .oneshot(request)
        .await
        .expect("service answers");
    assert_eq!(response.status(), StatusCode::OK);
    let raw = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let body: serde_json::Value = serde_json::from_slice(&raw).expect("body is JSON");
    assert_eq!(body["supported"], serde_json::json!(true));
    assert_eq!(body["available"], serde_json::json!(true));
    handle.join().expect("server thread");
    std::env::remove_var("NOTE_HARBOR_BROWSER_CDP_URL");
    std::env::remove_var("NO_PROXY");
    std::env::remove_var("no_proxy");
}

#[tokio::test]
async fn preview_reports_cdp_failure_for_a_supported_url() {
    let _env = env_lock().await;
    std::env::set_var("NOTE_HARBOR_BROWSER_CDP_URL", "http://127.0.0.1:1");
    let (_dir, state) = test_state();
    let (status, body) = post_preview(
        create_app(state),
        serde_json::json!({
            "timeoutMs": 5000,
            "url": "https://www.pmgnotes.com/certlookup/123",
        }),
    )
    .await;
    assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    assert!(
        body["error"]
            .as_str()
            .unwrap_or("")
            .contains("Unable to reach"),
        "unexpected body: {body}"
    );
    std::env::remove_var("NOTE_HARBOR_BROWSER_CDP_URL");
}
