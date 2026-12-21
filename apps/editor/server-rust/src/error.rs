//! Handler error type and the SQLite availability classification it depends on.
//!
//! Kept out of `lib.rs` so the SQLite layer depends on this leaf module rather
//! than on the crate root: `db` -> `lib` -> `db` reads as a module cycle in the
//! architecture graph even though Rust has no compile-time cycle here. `lib.rs`
//! re-exports the public names, so callers still see
//! `editor_server_rust::AppError`.

use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

/// SQLite reports failures with a SQLITE_* code. Only the
/// availability codes mean the database can't be reached — constraint
/// failures are client mistakes, not an outage. Mirrors the
/// `DATABASE_UNAVAILABLE_PREFIXES` / `isDatabaseUnavailable` behavior
/// of the former Node backend.
pub const DATABASE_UNAVAILABLE_PREFIXES: &[&str] = &[
    "SQLITE_BUSY",
    "SQLITE_CANTOPEN",
    "SQLITE_CORRUPT",
    "SQLITE_IOERR",
    "SQLITE_LOCKED",
    "SQLITE_NOTADB",
    "SQLITE_PERM",
    "SQLITE_READONLY",
];

pub fn is_database_unavailable(code: &str) -> bool {
    DATABASE_UNAVAILABLE_PREFIXES
        .iter()
        .any(|prefix| code == *prefix || code.starts_with(&format!("{prefix}_")))
}

/// Handler error type. Route handlers return `Result<impl IntoResponse,
/// AppError>` so availability failures map to 503 exactly like
/// `databaseErrorHandler` does; everything else keeps its status.
#[derive(Debug)]
pub enum AppError {
    DatabaseUnavailable,
    Http { status: StatusCode, message: String },
}

impl AppError {
    pub fn db_unavailable_if(code: &str) -> Option<Self> {
        is_database_unavailable(code).then_some(Self::DatabaseUnavailable)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        match self {
            Self::DatabaseUnavailable => {
                json_error(StatusCode::SERVICE_UNAVAILABLE, "Database unavailable.")
            }
            Self::Http { status, message } => {
                // Non-error statuses would be nonsense on an error path, so
                // they clamp to 500 instead of leaking a 2xx/3xx.
                let code = status.as_u16();
                let status = if (400..600).contains(&code) {
                    status
                } else {
                    StatusCode::INTERNAL_SERVER_ERROR
                };
                json_error(status, &message)
            }
        }
    }
}

/// Renders `{ "error": message }` with the given status. Shared by the error
/// responses and the JSON 404 fallback.
pub(crate) fn json_error(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "error": message }))).into_response()
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod coverage_tests;
