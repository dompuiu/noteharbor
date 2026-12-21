use super::*;

#[tokio::test]
async fn too_large_answers_413_json() {
    let response = ArchiveError::too_large().into_response();
    assert_eq!(response.status(), StatusCode::from_u16(413).unwrap());
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let body: Value = serde_json::from_slice(&bytes).expect("body is JSON");
    assert_eq!(
        body,
        json!({ "error": "Archive exceeds maximum allowed size (5 GB)." })
    );
}
