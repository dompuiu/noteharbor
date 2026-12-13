//! Archive import/export/delete routes.
//!
//! Storage layout parity (recorded for ticket 04):
//! - Export zip: `banknotes.db` at the root + `images/` tree (or an empty
//!   `images/.keep` when there is nothing to carry), `application/zip`,
//!   filename `noteharbor-archive-YYYY-MM-DD.zip`, `no-store` cache headers,
//!   and `X-NoteHarbor-Omitted-Showcases: encodeURIComponent(JSON(names))`.
//! - The exported snapshot is renumbered 1..N per table (notes ordered by
//!   collection then display order), image `/api/images/notes/<old>/`
//!   prefixes rewritten to the new ids, retired `scrape_*` columns stripped,
//!   orphaned rows purged, `VACUUM`ed.
//! - Import stages through a temp dir (zip-slip guarded, `banknotes.db` +
//!   `images/` required, required tables verified) and applies in a single
//!   SQLite transaction: collections merge by case-insensitive name (same
//!   name replaced), showcases by name (replaced), labels by name (reused).
//!   `replace` (default) wipes local data first so ids restart at 1.
//!
//! Concurrency note: the former Node backend closed the database and swapped
//! whole data directories (`closeDatabase`/`reloadDatabase`). The Rust pool holds
//! open connections across requests, so this backend applies the staged content
//! in-place in one transaction instead — same post-condition, no pool
//! rebuild, no window where the database file is absent. The
//! `... Rollback also failed: ...` suffix therefore never triggers here; a
//! failed import rolls the transaction back and answers the plain message.
//!
//! Submodules: `parse` (request parsing), `snapshot` (sanitize, renumber,
//! filter), `export` (zip assembly), `import` (staging and in-place merge).

mod export;
mod import;
mod parse;
mod snapshot;

pub use export::{build_export_zip, default_archive_filename, run_export, ExportOutput};
pub use import::{
    clear_live_data, extract_archive, find_archive_data_dir, merge_archive_into_live, run_import,
    snapshot_live_database, verify_database_file, wipe_live_data, MAX_ARCHIVE_UPLOAD_BYTES,
    WIPE_SQL,
};
pub use parse::{encode_omitted_showcases_header, parse_import_mode, parse_selected_ids};
pub use snapshot::{
    build_filtered_export_snapshot, renumber_snapshot, CopyEntry, FilteredExport, RenumberPlan,
};

use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::{json, Value};

pub const IMAGE_API_PREFIX: &str = "/api/images/";

#[derive(Debug, Clone)]
pub struct ArchiveError {
    pub status: u16,
    pub message: String,
    pub current_operation: Option<String>,
}

impl ArchiveError {
    pub fn bad_request(message: impl Into<String>) -> Self {
        Self {
            status: 400,
            message: message.into(),
            current_operation: None,
        }
    }

    /// The staged upload outgrew the streaming cap: answers 413 as JSON so
    /// callers see a message instead of a dropped connection.
    pub fn too_large() -> Self {
        Self {
            status: 413,
            message: "Archive exceeds maximum allowed size (5 GB).".to_owned(),
            current_operation: None,
        }
    }

    pub fn internal(message: impl Into<String>) -> Self {
        Self {
            status: 500,
            message: message.into(),
            current_operation: None,
        }
    }

    pub fn unavailable() -> Self {
        Self {
            status: 503,
            message: "Database unavailable.".to_owned(),
            current_operation: None,
        }
    }
}

impl IntoResponse for ArchiveError {
    fn into_response(self) -> Response {
        let status = StatusCode::from_u16(self.status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
        let mut body = serde_json::Map::new();
        body.insert("error".to_owned(), json!(self.message));
        if let Some(op) = self.current_operation {
            body.insert("currentOperation".to_owned(), json!(op));
        }
        (status, axum::Json(Value::Object(body))).into_response()
    }
}

fn db_failed(error: rusqlite::Error) -> ArchiveError {
    ArchiveError::internal(error.to_string())
}

fn io_failed(error: std::io::Error) -> ArchiveError {
    ArchiveError::internal(error.to_string())
}

fn zip_failed(error: zip::result::ZipError) -> ArchiveError {
    ArchiveError::internal(error.to_string())
}

#[cfg(test)]
mod tests {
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
}

#[cfg(test)]
mod coverage_tests {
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
}
