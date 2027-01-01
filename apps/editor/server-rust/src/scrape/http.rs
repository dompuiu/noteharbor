//! The scrape routes: `POST /api/scrape/preview` plus the browser status and
//! launch endpoints.

use axum::{
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::routes::bad_request;

use super::browser::fetch_html;
use super::launcher::{open_scrape_browser, scrape_browser_status};
use super::parsers::{parse_pcgs, parse_pmg, parse_tqg, scraper_for_note, NoteRef, ScraperKind};
use super::urls::browser_cdp_url;

pub const NO_SCRAPER_MESSAGE: &str = "No scraper is implemented for this grading company yet.";

#[derive(Debug, Deserialize)]
struct PreviewPayload {
    url: Option<Value>,
    #[serde(rename = "timeoutMs")]
    timeout_ms: Option<Value>,
}

/// `POST /api/scrape/preview`: validates before touching a browser (400s),
/// then answers `{ scraped_data, images }`; fetch/parse failures are 500s.
/// Nothing is written to disk or the DB.
async fn preview(body: Option<Json<PreviewPayload>>) -> Response {
    let url = body
        .as_ref()
        .and_then(|Json(payload)| payload.url.as_ref())
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_owned();
    if url.is_empty() {
        return bad_request("A URL is required.");
    }
    let kind = match scraper_for_note(&url, "") {
        Some(kind) => kind,
        None => return bad_request(NO_SCRAPER_MESSAGE),
    };
    let timeout_ms = body
        .as_ref()
        .and_then(|Json(payload)| payload.timeout_ms.as_ref());
    // `timeoutMs` is cloned out of the request guard (which is not `Clone`)
    // so the fetch future owns its input.
    let timeout_value: Option<Value> = timeout_ms.cloned();
    let html = match fetch_html(&url, &browser_cdp_url(), kind, true, timeout_value.as_ref()).await
    {
        Ok(html) => html,
        Err(message) => {
            // Keeps the `isNoScraper` status mapping: the
            // early return above already covers it, but the mapping stays so
            // a future fetch path that throws selection errors keeps the 400.
            let status = preview_error_status(&message);
            return (status, Json(json!({ "error": message }))).into_response();
        }
    };
    (
        axum::http::StatusCode::OK,
        Json(preview_json(&html, &url, kind)),
    )
        .into_response()
}

pub(super) fn preview_error_status(message: &str) -> axum::http::StatusCode {
    if message.contains(NO_SCRAPER_MESSAGE) {
        axum::http::StatusCode::BAD_REQUEST
    } else {
        axum::http::StatusCode::INTERNAL_SERVER_ERROR
    }
}

pub(super) fn preview_json(html: &str, url: &str, kind: ScraperKind) -> Value {
    let note = NoteRef::for_preview();
    let parsed = match kind {
        ScraperKind::Pmg => parse_pmg(html, url, &note),
        ScraperKind::Pcgs => parse_pcgs(html, url, &note),
        ScraperKind::Tqg => parse_tqg(html, url, &note),
    };
    json!({
        "scraped_data": Value::Object(parsed.details),
        "images": parsed.images.iter().map(|image| json!({
            "type": image.side,
            "variant": image.variant,
            "sourceUrl": image.url,
        })).collect::<Vec<_>>(),
    })
}

/// `GET /api/scrape/browser/status`: whether the configured CDP endpoint is
/// reachable and whether a launch is currently underway.
async fn browser_status() -> Response {
    (
        axum::http::StatusCode::OK,
        Json(scrape_browser_status().await),
    )
        .into_response()
}

/// `POST /api/scrape/browser/open`: launches the scrape browser when the CDP
/// endpoint is unavailable. Returns the same status shape as the status route.
async fn open_browser() -> Response {
    (
        axum::http::StatusCode::OK,
        Json(open_scrape_browser().await),
    )
        .into_response()
}

pub fn scrape_router() -> Router<crate::AppState> {
    Router::new()
        .route("/api/scrape/preview", post(preview))
        .route("/api/scrape/browser/status", get(browser_status))
        .route("/api/scrape/browser/open", post(open_browser))
}
