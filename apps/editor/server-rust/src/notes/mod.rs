//! Notes + tags routes plus the note/tag database helpers.
//!
//! Behavior notes (ticket 09):
//! - Notes/tags routers are dual-mounted: `/api/collections/:id/notes|tags`
//!   and bare `/api/notes|tags` (bare resolves the first collection in
//!   sidebar order). `GET /api/notes?scope=all` lists every collection in
//!   sidebar order and works on an empty library; any other `scope`, or
//!   `scope=all` on a collection path, answers `400`. A bare route on an empty
//!   library answers `500 { error: 'No collections available.' }` — the
//!   db-layer throw rendered as a response instead of hanging without a
//!   response.
//! - Route-level catch semantics are: POST/PUT/reorder/move
//!   answer any database failure as 400 with the message (404s for unknown
//!   collections/notes preserved), while GET/DELETE propagate `AppError`
//!   (503/500). Collection-id validation (`400`/`404`) runs before payload
//!   validation, and move checks run target → same → target-exists → mode →
//!   reference in this order (so a bad mode against a missing target is 404).
//! - The scoped bulk move (`POST /api/collections/:id/notes/move`) checks the
//!   destination in that same order, then validates `note_ids`, then moves
//!   every id in one transaction: a bad id, mode, reference or same-collection
//!   target rejects the whole request and leaves both collections untouched.
//! - The scoped bulk Tag write (`POST /api/collections/:id/notes/tags`) is one
//!   transaction too: unknown or foreign ids answer 404, and duplicate ids, a
//!   Tag in both lists, or two empty lists answer 400 with nothing written.
//!   `add` finds or creates in the collection's scope; `remove` drops only the
//!   link. The answer's `notes` follow `note_ids` order.
//! - A single note's unparsable id is never 400: it matches no row and answers
//!   `404 { error: 'Note not found.' }`. The bulk route is stricter: a
//!   non-positive or unknown id answers 400 and moves nothing.
//! - Multipart and JSON share one handler each for POST/PUT (Axum cannot
//!   split one path+method by content type). Multipart text fields map to the
//!   same sanitizer as JSON; repeated `tags` fields collect into an array
//!   (the UI appends one field per tag). Files under unknown field names are
//!   ignored rather than rejected.
//! - Image slots, URL download (http→https upgrade, 15 MB cap), delete and
//!   generate-thumbnail flags, and stale-file cleanup follow the same steps;
//!   per-file uploads over 15 MB answer 400 (the whole request fails — same
//!   status family, explicit message).
//!
//! Submodules: `model` (Note/Tag row shapes and reads), `projection` (`fields`
//! query projection), `writes` (payload sanitization, tag links, siblings and
//! the mutation helpers), `image_pipeline` (the `buildNextImages` port) and
//! `http` (routers and handlers). This module re-exports the public API, so
//! callers keep importing from `crate::notes`.

mod http;
mod image_pipeline;
mod model;
mod projection;
mod writes;

pub use http::{notes_router, tags_router};
pub use image_pipeline::{normalize_scraped_url, MAX_IMAGE_BYTES};
pub(crate) use model::notes_with_tags_by_ids;
pub use model::{Note, Tag};
pub(crate) use writes::sibling_counts;
pub use writes::{
    node_string, normalize_denomination, normalize_issue_date, normalize_tag_name, normalize_tags,
    sanitize_payload, MoveMode, NotePayload,
};
