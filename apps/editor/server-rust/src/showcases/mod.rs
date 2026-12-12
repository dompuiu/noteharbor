//! Showcases + nodes + categories routes plus the showcase database helpers.
//!
//! Behavior notes (ticket 10):
//! - Showcase CRUD + order, node tree building with embedded notes, placement
//!   rules (top-level categories, groupings under category/grouping, notes
//!   under parents), node reorder/rename/cover/delete, category pool with
//!   get-or-create and delete of unplaced labels.
//! - Route-level catch semantics are: POST/PUT/reorder
//!   answer any database failure as 400 with the message (existence checks
//!   before the `try` still propagate 503/500, 404s preserved), while
//!   GET/DELETE propagate `AppError`.
//! - `readShowcaseId`/`parseId` use `Number()` coercion (`js_number`): an
//!   unparsable id is 400, an unknown id is 404. Node ids in reorder bodies
//!   use `Number()` too: NaN can never join the permutation, so the reorder
//!   fails with the permutation message, like the original membership check.
//! - Category placements check only `parent_id` for the top-level rule (a
//!   `parent_node_id` alias does not trigger it), groupings require
//!   `parent_id`, and the notes batch reads `parent_id ?? parent_node_id`.
//!   Node reorder reads only the canonical
//!   `parent_node_id`/`node_ids` keys.
//! - The tree nests rows ordered `position, id` at every level; note and cover
//!   payloads are full `rowToNote` shapes with their tags.

mod categories;
mod http;
mod model;
mod nodes;

// The public surface stays exactly what `showcases.rs` exported, so callers
// (`lib.rs`) do not change.
pub use categories::{create_category, delete_category, rename_category};
pub use http::{categories_router, nodes_router, showcases_router};
pub use model::{
    CatalogEntry, CatalogEntryPayload, Category, Showcase, ShowcaseNode, create_showcase,
    delete_showcase, normalize_name, rename_showcase, reorder_showcases,
};
