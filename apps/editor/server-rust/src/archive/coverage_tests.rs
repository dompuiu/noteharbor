use super::*;

#[test]
fn error_helpers_build_the_documented_payloads() {
    let unavailable = ArchiveError::unavailable();
    assert_eq!(unavailable.status, 503);
    assert_eq!(unavailable.message, "Database unavailable.");

    let db = db_failed(rusqlite::Error::InvalidQuery);
    assert_eq!(db.status, 500);
    assert!(db.message.contains("Query"), "{}", db.message);

    let io = io_failed(std::io::Error::other("disk"));
    assert_eq!(io.status, 500);
    assert!(io.message.contains("disk"), "{}", io.message);
}

#[tokio::test]
async fn conflict_payloads_carry_the_running_operation() {
    let conflict = ArchiveError {
        status: 409,
        message: "busy".to_owned(),
        current_operation: Some("exporting_archive".to_owned()),
    };
    let response = conflict.into_response();
    assert_eq!(response.status(), StatusCode::CONFLICT);
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body");
    let body: Value = serde_json::from_slice(&bytes).expect("json");
    assert_eq!(
        body,
        json!({ "error": "busy", "currentOperation": "exporting_archive" })
    );
}
