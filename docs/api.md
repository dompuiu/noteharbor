# HTTP API

The editor server listens on `127.0.0.1:3002` in development. Errors return
JSON with an `error` message. Mutating requests take the cross-process write
gate and answer `409` when another editor instance holds it past the timeout.

Notes, tags, and related writes are scoped per collection. Routes without a
collection prefix use the first collection in `display_order`, then `id`. The
`/api/collections/:collectionId/...` routes take the same bodies and return the
same shapes for an explicit collection. `GET /api/notes?scope=all` is the
exception: it lists every collection, ordered by collection `display_order` and
then each note's `display_order`.

## Collections

```text
GET /api/collections
-> {
     collections: [
       { id, name, display_order, note_count, created_at, updated_at },
       ...
     ]
   }

POST /api/collections
Body: { name? }
// a blank or omitted name gets "Collection", "Collection 2", and so on
-> 201 { collection }

POST /api/collections/reorder
Body: { ids: [id, ...] }   // every collection, in the new order
-> { collections }

PUT /api/collections/:collectionId
Body: { name }
-> { collection }

DELETE /api/collections/:collectionId
-> { success: true }
```

Deleting a collection deletes its notes, tags, and note images. There is no
default collection and no promotion step.

## Health

```text
GET /api/health
-> { ok: true }
```

Unavailable databases answer `503` with `{ ok: false }`.

## Notes

```text
GET /api/notes?fields=id,denomination,serial
GET /api/notes?scope=all&fields=id,collection_id,denomination
-> { notes: [NoteWithTags or projected objects, ...] }
```

`scope=all` lists every collection in sidebar order; it is only valid on
`/api/notes` and an unknown scope answers `400`. Every other bare `/api/notes`
call uses the first collection. The optional `fields` query limits each row to
the named fields. It accepts
`id`, `collection_id`, `display_order`, `denomination`, `issue_date`,
`catalog_number`, `grading_company`, `grade`, `watermark`, `serial`, `url`,
`notes`, `owned`, `scraped_data`, `images`, `created_at`, `updated_at`, and
`tags`. Without `fields`, each row is a full `NoteWithTags`.

```text
POST /api/notes
Content-Type: application/json or multipart/form-data
Body: {
  denomination,          // required on create
  issue_date,
  catalog_number,
  grading_company,
  grade,
  watermark,
  serial,
  url,
  notes,
  owned: false,          // library-wide; omitted on create means false
  scraped_data,          // JSON object or JSON string
  tags: ["tag1", "tag2"],
  image_front_full?,
  image_front_thumbnail?,
  image_back_full?,
  image_back_thumbnail?
}
-> 201 { note: NoteWithTags }

GET /api/notes/:id
-> { note: NoteWithTags }
-> 404 if not found

GET /api/notes/:id/siblings
-> { siblings: [NoteWithTags, ...] }

PUT /api/notes/:id
Content-Type: application/json or multipart/form-data
// accepts the same fields as create, plus:
// image_front_full_url, image_back_full_url
// delete_image_<type>_<variant>: true
// generate_image_<type>_thumbnail_from_full: true
-> { note: NoteWithTags }

DELETE /api/notes/:id
-> { success: true }

POST /api/notes/reorder
Body: { ids: [number, ...] }   // every note in the collection, in the new order
-> { notes: [NoteWithTags, ...] }

POST /api/notes/:id/move
Body: {
  target_collection_id,
  position_mode: "start" | "end" | "before" | "after",
  position_reference_id? // required for "before" and "after"
}
-> { note: NoteWithTags }
```

Collection-scoped variants:

```text
POST /api/collections/:collectionId/notes/move
Body: {
  note_ids: [number, ...],
  target_collection_id,
  position_mode: "start" | "end" | "before" | "after",
  position_reference_id?
}
-> { notes: [NoteWithTags, ...] }
// One transaction. A bad id or position moves nothing and each note moves
// once. The answer keeps the caller's order.

POST /api/collections/:collectionId/notes/tags
Body: {
  note_ids: [number, ...],
  add: ["tag1", ...],
  remove: ["tag2", ...]
}
-> { notes: [NoteWithTags, ...] }
// One transaction. Unknown or foreign ids answer 404. Duplicate note ids, a
// tag in both lists, or two empty lists answer 400. Adding finds or creates
// the tag in the collection. Removing drops only the link.

POST /api/collections/:collectionId/notes/ownership
Body: {
  note_ids: [number, ...],
  owned: boolean
}
-> { notes: [NoteWithTags, ...] }
// One transaction. Unknown or foreign ids answer 404. Duplicate note ids, an
// empty list, or a missing or non-boolean owned answers 400. owned is
// library-wide.
```

`NoteWithTags` contains the note columns plus `tags: [{ id, name }]`, parsed
`scraped_data`, and normalized `images`. Moving a note to another collection
re-attaches its tags to that collection.

## Tags

```text
GET /api/tags
GET /api/collections/:collectionId/tags
-> { tags: [{ id, name }, ...] }

GET /api/tags/suggestions
GET /api/collections/:collectionId/tags/suggestions
-> { tags: [{ id, name }, ...] }
```

## Showcases

A Showcase is a presentation tree of Category placements, Groupings, Note
nodes, and Placeholders. See [ADR 0001](adr/0001-showcase-node-tree.md).

```text
GET /api/showcases
-> {
     showcases: [
       { id, name, display_order, note_count, entry_count, owned_count,
         catalog_entry_count, required_collection_ids, category_ids,
         created_at, updated_at },
       ...
     ]
   }
```

`note_count` counts note nodes. `catalog_entry_count` counts Placeholders.
`entry_count` is their sum. `owned_count` counts note nodes whose note is
owned. `required_collection_ids` lists collections referenced by note or cover
notes. `category_ids` lists pool labels the Showcase places.

```text
POST /api/showcases
Body: { name? }
// a blank or omitted name gets "Showcase", "Showcase 2", and so on
-> 201 { showcase }

PUT /api/showcases/order
Body: { ids: [id, ...] }   // every showcase, in the new order
-> { showcases }

PUT /api/showcases/:showcaseId
Body: { name }
-> { showcase }

DELETE /api/showcases/:showcaseId
-> { success: true }

GET /api/showcases/:showcaseId/tree
-> { showcase_id, nodes: [ShowcaseNode, ...] }
// nested and ordered by position, then id
```

Node creation:

```text
POST /api/showcases/:showcaseId/nodes
Body:
  { type: "category", category_id }
  { type: "category", name }
  { type: "grouping", parent_id, name }
  { type: "notes", parent_id, note_ids: [id, ...] }
  { type: "catalog_entry", parent_id, entry: {
      catalog_number, denomination, issue_date, source, notes
    } }
-> 201 { node }    // category, grouping, or catalog_entry
-> 201 { nodes }   // notes batch, in the requested order
```

Node updates and moves:

```text
PUT /api/nodes/order
Body: { showcase_id, parent_node_id, node_ids: [id, ...] }
// parent_node_id null means top level; node_ids must be a full permutation
-> { nodes }

PUT /api/nodes/:nodeId
Body:
  { name }                      // grouping name or category placement label
  { cover_note_id: id | null }  // grouping manual cover
  { note_id }                   // swap a note node, or fill a placeholder
  { entry: { catalog_number, denomination, issue_date, source, notes } }
                                // replace placeholder metadata
-> { node }
```

A category placement rename changes only that Showcase. Reusing a pool name
adopts that label, a new name creates one, and the abandoned label is deleted
when no placement uses it.

```text
PUT /api/nodes/:nodeId/move
Body: { parent_node_id: id | null, position }
// position is the final zero-based index after the node leaves its old list
-> { node }

POST /api/nodes/:nodeId/duplicate
Body: { showcase_id, parent_id? }
-> 201 { node }
// Copies a Category placement or Grouping subtree into another Showcase.
// Notes stay referenced and the source stays in place. A Category stays
// top-level and keeps its pool label. A Grouping needs a Category placement
// or Grouping in the target Showcase as parent_id. Notes and Placeholders
// cannot be duplicated.

DELETE /api/nodes/:nodeId
-> { success: true }
// Removes the node and its subtree. A Category label stays in the pool.
```

`ShowcaseNode` shape:

```text
{ id, node_type, name, category_id, parent_node_id, note_id, cover_note_id,
  position, note, cover_note, children: [ShowcaseNode, ...],
  sibling_count?,         // note nodes only
  entry? }                // catalog_entry nodes only
```

`note` is the referenced note and `cover_note` is a grouping's manual cover.
`entry` carries the Placeholder metadata fields.

## Categories

Categories are the shared label pool. Creating a name that already exists,
ignoring case, returns the existing label.

```text
GET /api/categories
-> {
     categories: [
       { id, name, showcase_count, created_at, updated_at },
       ...
     ]
   }

POST /api/categories
Body: { name }
-> 201 { category }

PUT /api/categories/:id
Body: { name }
-> { category }

DELETE /api/categories/:id
-> { success: true }
```

Renaming a label updates every placement. A duplicate name is refused.
Deleting a label is refused while any Showcase places it. A placement rename
through `PUT /api/nodes/:nodeId` affects only that Showcase and can delete an
unused label left behind.

## Operations

```text
GET /api/operations/status
-> {
     currentOperation:
       "idle" | "importing_archive" | "exporting_archive" |
       "clearing_data",
     isBusy: boolean,
     startedAt: string | null,
     details: object | null
   }
```

## Archive export and import

```text
GET /api/archive/export?collectionIds=1,2&showcaseIds=3,4
-> downloads noteharbor-archive-YYYY-MM-DD.zip
```

Both query parameters are optional. Omitting `collectionIds` exports every
collection. Omitting `showcaseIds` exports every Showcase. When collections are
selected, Showcases that reference unselected collections are omitted. When
Showcases are selected, each selected Showcase must have all its required
collections selected.

```text
POST /api/archive/import?mode=replace
Content-Type: multipart/form-data
Body: file (.zip), optional mode field
// mode is "replace" or "merge"; query wins over body; default is "replace"
-> { success: true, mode: "replace" | "merge", currentOperation: "idle" }

DELETE /api/archive/data
-> { success: true, currentOperation: "idle" }
```

Replacing imports wipe current collections, Showcases, and images before
loading the archive. Merging replaces collections with matching names and keeps
collections missing from the archive. The archive contains `banknotes.db` and
`images/`.

## Scraping

```text
POST /api/scrape/preview
Body: { url, timeoutMs? }
-> { scraped_data, images: [{ type, variant, sourceUrl }] }

GET /api/scrape/browser/status
-> { supported, available, launching, error: string | null }

POST /api/scrape/browser/open
-> { supported, available, launching, error: string | null }
```

Auto Populate calls the preview route from the Note editor. Supported sources
are PMG, PCGS, and TQG. The route does not write to the database or disk.
`timeoutMs` defaults to 45000 and is clamped to 5 to 120 seconds. The CDP
endpoint comes from `NOTE_HARBOR_BROWSER_CDP_URL` and defaults to
`http://localhost:9222`.

The browser routes expose the launcher to both `pnpm dev` and the desktop app.
`status` probes the configured CDP endpoint with the `launching` flag. `open`
returns immediately when CDP is already reachable; otherwise it launches
Chrome/Chromium with a dedicated `noteharbor-cdp` profile on Windows, macOS,
Linux, or WSL (using Windows Chrome through `/mnt/c` when no Linux browser is
installed). `NOTE_HARBOR_CHROME_PATH` overrides the executable path.

The server reuses the last open tab whose URL matches after removing a
`#fragment` and one trailing `/`. If none matches, it tries the last tab for
the same graded note on the same grading site. Otherwise it opens a new tab.
The reused or new tab is activated and the browser window is raised on a best
effort basis.

After navigation, the server polls every 300 ms until the page contains the
marker for its parser, for up to 15 seconds. The markers are
`certlookup-wrapper` for PMG, `certNo:` for PCGS, and `query_wrap` for TQG. A
page that never contains its marker returns the last HTML read. Parsers live in
`apps/editor/server-rust/src/scrape/parsers.rs`.
