//! The `POST /api/scrape/preview` route.

use axum::{
    response::{IntoResponse, Response},
    routing::post,
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::routes::bad_request;

use super::browser::fetch_html;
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
    let html = match fetch_html(
        &url,
        &browser_cdp_url(),
        kind,
        true,
        timeout_value.as_ref(),
    )
    .await
    {
        Ok(html) => html,
        Err(message) => {
            // Keeps the `isNoScraper` status mapping: the
            // early return above already covers it, but the mapping stays so
            // a future fetch path that throws selection errors keeps the 400.
            let status = if message.contains(NO_SCRAPER_MESSAGE) {
                axum::http::StatusCode::BAD_REQUEST
            } else {
                axum::http::StatusCode::INTERNAL_SERVER_ERROR
            };
            return (status, Json(json!({ "error": message }))).into_response();
        }
    };
    let note = NoteRef::for_preview();
    let parsed = match kind {
        ScraperKind::Pmg => parse_pmg(&html, &url, &note),
        ScraperKind::Pcgs => parse_pcgs(&html, &url, &note),
        ScraperKind::Tqg => parse_tqg(&html, &url, &note),
    };
    (
        axum::http::StatusCode::OK,
        Json(json!({
            "scraped_data": Value::Object(parsed.details),
            "images": parsed.images.iter().map(|image| json!({
                "type": image.side,
                "variant": image.variant,
                "sourceUrl": image.url,
            })).collect::<Vec<_>>(),
        })),
    )
        .into_response()
}

pub fn scrape_router() -> Router<crate::AppState> {
    Router::new().route("/api/scrape/preview", post(preview))
}
