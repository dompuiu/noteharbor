use super::*;

#[test]
fn availability_prefixes_match_exact_and_suffixed_codes() {
    for prefix in [
        "SQLITE_BUSY",
        "SQLITE_CANTOPEN",
        "SQLITE_CORRUPT",
        "SQLITE_IOERR",
        "SQLITE_LOCKED",
        "SQLITE_NOTADB",
        "SQLITE_PERM",
        "SQLITE_READONLY",
    ] {
        assert!(is_database_unavailable(prefix), "exact {prefix}");
        assert!(
            is_database_unavailable(&format!("{prefix}_SNAPSHOT")),
            "suffixed {prefix}"
        );
    }
}

#[test]
fn constraint_and_unrelated_codes_are_not_outages() {
    for code in [
        "SQLITE_CONSTRAINT_UNIQUE",
        "SQLITE_CONSTRAINT",
        "SQLITE_BUS",
        "XSQLITE_BUSY",
        "",
        "ECONNREFUSED",
    ] {
        assert!(!is_database_unavailable(code), "code {code}");
    }
}

#[tokio::test]
async fn database_unavailable_maps_to_503_json() {
    let response = AppError::DatabaseUnavailable.into_response();
    assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let body: serde_json::Value = serde_json::from_slice(&bytes).expect("body is JSON");
    assert_eq!(body, json!({ "error": "Database unavailable." }));
}

#[tokio::test]
async fn http_error_maps_status_and_clamps_out_of_range() {
    let response = AppError::Http {
        status: StatusCode::BAD_REQUEST,
        message: "Denomination is required.".to_owned(),
    }
    .into_response();
    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body reads");
    let body: serde_json::Value = serde_json::from_slice(&bytes).expect("body is JSON");
    assert_eq!(body, json!({ "error": "Denomination is required." }));

    for status in [StatusCode::OK, StatusCode::from_u16(302).unwrap()] {
        let clamped = AppError::Http {
            status,
            message: "x".to_owned(),
        }
        .into_response();
        assert_eq!(clamped.status(), StatusCode::INTERNAL_SERVER_ERROR);
    }
}
