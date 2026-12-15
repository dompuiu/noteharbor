# Note Harbor

Local collection software for managing and presenting banknote archives. This
monorepo contains the editable Note Harbor Editor plus a separate read-only
Flutter viewer that consumes exported archives.

## Stack

- **Editor backend**: Rust (Axum), SQLite (rusqlite, bundled)
- **Editor frontend**: React, React Router, Vite
- **Desktop editor**: Tauri 2 (embeds the Rust backend)
- **Viewer**: Flutter (bundled-data, read-only)
- **Scraping**: Rust + `chromiumoxide` (CDP attach to an already-running
  browser, no managed browser install)
- **Package manager**: pnpm workspaces (version pinned via `packageManager` in
  `package.json`)

---

## Workspace Layout

This is a pnpm workspace with apps under `apps/`:

- **`apps/editor/server-rust`** — Rust (Axum) + SQLite backend (routes,
  scrapers, DB access)
- **`apps/editor/ui-react`** — React + Vite frontend for the editor
- **`apps/editor/desktop-tauri`** — Tauri shell that embeds the Rust server and
  web build
- **`apps/viewer/flutter`** — the read-only Flutter viewer

Local data (SQLite DB + images) lives in `data/` by default; see
[Environment variables](#environment-variables) to override the location.

`data/` is gitignored, so new Git worktrees would otherwise start with an empty
database. `pnpm install` points Git at the committed hooks in `.githooks/`
(`scripts/install-hooks.js`, `core.hooksPath=.githooks`), and
`.githooks/post-checkout` links the primary checkout's `data/` into every new
worktree and runs `pnpm install --frozen-lockfile` there when dependencies are
missing. The path is relative to each worktree root, so every checkout uses its
own committed hooks; re-running the installer repairs a clone that lost the
setting. Run it manually with:

```bash
node scripts/install-hooks.js
```

`pnpm gate:drill` checks a commit gate by breaking it on purpose. It applies a
single-file change and stages it. Most cases expect the hook to refuse the
commit; the Prettier-only cases expect it to commit after `format:staged`
rewrites and re-stages the file. `pnpm gate:drill reset` puts the original
bytes back and touches nothing else; after a drill commit, drop the commit
yourself.

| Case           | Breaks                         | Expect |
| -------------- | ------------------------------ | ------ |
| `rust-fmt`     | rustfmt                        | refuse |
| `rust-clippy`  | clippy                         | refuse |
| `rust-test`    | Rust tests                     | refuse |
| `rust-deps`    | cargo-deny licence allowlist   | refuse |
| `ts-lint`      | UI oxlint                      | refuse |
| `ts-tsc`       | UI typecheck                   | refuse |
| `ts-arch`      | dependency-cruiser             | refuse |
| `ts-dead`      | Knip                           | refuse |
| `ts-test`      | vitest                         | refuse |
| `viewer-lint`  | flutter analyze                | refuse |
| `viewer-test`  | flutter test                   | refuse |
| `scripts-lint` | scripts oxlint                 | refuse |
| `scripts-test` | scripts node:test suite        | refuse |
| `md-lint`      | markdownlint                   | refuse |
| `json-format`  | Prettier parse error           | refuse |
| `css-format`   | Prettier CSS spacing           | commit |
| `md-prettier`  | Prettier Markdown list markers | commit |
| `dup`          | jscpd duplication threshold    | refuse |

Flip `css-format` and `md-prettier` to `expected: "refuse"` and give each a
refusal line in `expect` only if the hook starts refusing format-only edits
instead of rewriting them.

The pre-commit hook reads its gates from `scripts/gates.js`. It formats every
staged file Prettier supports and re-stages it, then runs the gates those paths
need: cargo and cargo-deny for Rust and dependency files, oxlint, tsc,
dependency-cruiser, Knip, and vitest for the UI, flutter analyze and tests for
Dart, oxlint and jscpd for Rust, UI, and Dart source, oxlint and tests for
scripts, and markdownlint for Markdown.
A stylesheet commit, or a JSON file outside the UI inputs, is formatted without
the UI suite.

The pre-push hook gates Rust and UI coverage for Rust- and UI-touching
pushes; the coverage section below lists when each runs and how to skip them.

The primary checkout must already have `data/`. Several Editor instances may
share it: mutating requests take a cross-process write gate, so writes serialize
instead of colliding, while reads stay parallel. The gate is per machine — don't
point instances on different computers at one synced folder.

For current file-level structure, browse the repo directly rather than relying
on a tree snapshot here.

---

## Getting Started

### Prerequisites

- Node.js 22+
- pnpm (run `corepack enable`, which picks up the version pinned in
  `package.json`'s `packageManager` field)
- Rust. On Linux the checks and the Tauri build also need the WebKitGTK, GTK 3,
  and DBus development packages. The Rust gate names the `apt install` command
  when one is missing.

### Install

```bash
pnpm install
```

No browser install step is needed: the scraper only attaches to an
already-running browser over CDP (see
[Use a Windows Chrome from WSL via CDP](#use-a-windows-chrome-from-wsl-via-cdp));
it never launches a Playwright-managed browser.

### Run the checks

Run `pnpm install` once per worktree first: the format, UI, and script gates use
the installed packages.

```bash
pnpm lint                     # all apps, scripts, deps, docs, and dup
pnpm lint:apps                # editor and viewer
pnpm lint:editor              # editor Rust and React UI
pnpm lint:editor:rust
pnpm lint:editor:rust:deps    # cargo deny dependency audit
pnpm lint:editor:ui           # oxlint, tsc, dependency-cruiser, and Knip
pnpm lint:editor:ui:arch      # React UI import boundaries
pnpm lint:editor:ui:dead      # Knip on the React UI
pnpm lint:viewer              # flutter analyze
pnpm lint:scripts
pnpm lint:docs                # Prettier and markdownlint on Markdown
pnpm lint:dup                 # jscpd duplication gate

pnpm test                     # all apps and scripts
pnpm test:apps                # editor and viewer
pnpm test:editor              # editor Rust and React UI
pnpm test:editor:rust
pnpm test:editor:ui
pnpm test:viewer              # flutter test
pnpm test:scripts

pnpm check                    # format:check, lint, and test
```

The viewer commands need `flutter` on `PATH`.
`lint:editor:ui:dead` runs Knip on the React app to fail on its default
findings, including unused files, exports, types, and dependencies.
`lint:editor:ui:arch` runs dependency-cruiser on the React UI sources with the
rules in `.dependency-cruiser.cjs`: cycles, imports outside `src`, and the layer
boundaries under `src`, including type-only imports. The rule comments in the
config name each boundary. The root `typescript@6` install supplies the
compiler API dependency-cruiser needs because the UI app's TypeScript 7.0 does
not expose it.
On Linux both Rust scripts first check the Tauri build packages and print the
`apt install` command when one is missing.
`lint:docs` checks every tracked Markdown file with Prettier and markdownlint,
and `lint:editor:rust:deps` audits dependencies. `lint:docs -- --staged` checks
the staged
Markdown blobs in the index. `fix:docs` applies their automatic fixes and stays
outside `lint`.
`lint:dup` runs jscpd on the React UI TypeScript and TSX source, the Rust server
source, and the Flutter viewer library. It excludes tests, `test` helpers, and
blocks under 100 tokens. It fails when duplicated lines exceed 0.57% and writes
the JSON report to `.jscpd/jscpd-report.json`.

The Rust gate uses sccache 0.21.0 or newer from `PATH` or the cached binary
from `pnpm setup:sccache`: `~/.cache/noteharbor/bin/sccache` on Linux and
macOS, or `%LOCALAPPDATA%\noteharbor\bin\sccache.exe` on Windows. If neither
is usable, the gate runs the setup script once and falls back if the download
fails. `pnpm setup:sccache` installs the pinned release for the current
platform and architecture when the cached binary is missing or unusable,
checking its SHA-256 before installing it. The
sccache path sets `RUSTC_WRAPPER` to the sccache binary, points `SCCACHE_DIR`
at `~/.cache/noteharbor/sccache` on Linux and macOS or
`%LOCALAPPDATA%\noteharbor\sccache` on Windows, and sets `SCCACHE_BASEDIRS`
to the worktree root so cache entries can cross worktrees. The gate also sets
`SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS` to
`CARGO_MANIFEST_DIR,CARGO_MANIFEST_PATH`, so crates that bake in an absolute
manifest path stay per worktree. It sets `SCCACHE_ALLOW_INCREMENTAL=cache`,
ignores `CARGO_TARGET_DIR` and `NOTE_HARBOR_CARGO_TARGET`, and leaves
`CARGO_INCREMENTAL` unset, so each worktree uses its own `target` with
incremental compilation enabled and no workspace clean. sccache caches
clippy-driver calls as well as rustc rlibs. Crates that link, including
binaries, test binaries, and proc macros, still recompile in each worktree.
`NOTE_HARBOR_SCCACHE_DIR` overrides a pre-set `SCCACHE_DIR`, which overrides
the platform default, `NOTE_HARBOR_SCCACHE_BIN` overrides the binary path,
and `node scripts/cargo-cache.js --print-sccache` prints the cache result.

Without sccache 0.21.0 or newer, or when setup fails, the gate falls back to
one shared target directory across worktrees: `~/.cache/noteharbor/cargo-target`
on Linux and macOS, or `%LOCALAPPDATA%\noteharbor\cargo-target` on Windows.
`NOTE_HARBOR_CARGO_TARGET` overrides a pre-set `CARGO_TARGET_DIR`, which in
turn overrides the platform default, and
`node scripts/cargo-cache.js --print` prints the result. Every fallback gate
run removes and rebuilds the workspace crates, because cargo keys their
artifacts by name and version and would otherwise reuse another worktree's
test binaries. Deleting either cache affects every worktree using it.
`cargo run`, `tauri dev`, and rust-analyzer still use the worktree's own
`target`.

Coverage is separate too, because an instrumented build needs its own target
dir:

```bash
pnpm test:editor:rust:cov         # run the suite, check floors and the ratchet
pnpm test:editor:rust:cov:status  # is the last green run still valid for this tree?
pnpm clean:editor:rust:cov        # drop this worktree's coverage target/stamp
```

`test:editor:rust:cov` fails below the absolute floors and when a row falls
more than 0.5 points below `scripts/coverage-baseline.json`. A green run raises
the rows in that file and writes `target/coverage-stamp.json`, which
`test:editor:rust:cov:status` compares against the current Rust tree. Each
worktree gets its own instrumented
target under `coverage/` in the gate cache, so parallel runs do not merge each
other's profiles. The coverage build measured 7.5 GB.

The React UI has its own coverage gate with the same shape:

```bash
pnpm test:editor:ui:cov         # run the UI suite, check floors and baseline
pnpm test:editor:ui:cov:status  # is the last green run still valid for this tree?
pnpm clean:editor:ui:cov        # drop the UI coverage report and stamp
```

`test:editor:ui:cov` runs `vitest run --coverage` for `apps/editor/ui-react` and
fails below the absolute floors or when a row falls more than 0.5 points
below `scripts/ui-coverage-baseline.json`. A green run raises the rows in
that file and writes `target/ui-coverage-stamp.json`, which
`test:editor:ui:cov:status` compares against the current UI tree. The report goes
to `target/ui-coverage/`. Floors and exemptions live in
`scripts/check-ui-cov.js`; never lower a floor or widen an exemption to make
a run pass.

The pre-push hook runs the Rust gate when the pushed commits touch
`apps/editor/server-rust/`, `Cargo.toml`, or `Cargo.lock`, and the UI gate
when they touch `apps/editor/ui-react/`, `pnpm-lock.yaml`, or the root
`package.json`. Rust runs first. Each gate tries its status command first
and skips the full run when the stamp matches. The stamp hashes the working
tree, so the hook trusts it only when every pushed commit is HEAD and that
gate's working tree is clean; otherwise it runs the full suite for any
matching push. Tag pushes and branch deletes skip. `SKIP_COV=1 git push`
prints a skip and pushes without coverage; `git push --no-verify` bypasses
all hooks. A cold Rust instrumented run compiles every dependency and takes
minutes.

### Run the editor in development

```bash
pnpm dev
```

This starts:

- the Rust API on `http://127.0.0.1:3002`, or on an ephemeral port when 3002 is
  already taken (the bound port is printed)
- the Vite app on `http://localhost:5173` (or the next free port), proxying
  `/api` to the port the API actually bound

`scripts/dev.js` reads the bound port from the server output and passes it to
Vite, so parallel worktrees don't fight over ports. A mutating request that
loses the cross-process write gate answers `409` until the other instance's
write finishes.

### Use a Windows Chrome from WSL via CDP

The packaged desktop app (Windows and macOS) launches its own CDP-enabled Chrome
automatically when you use Auto Populate, so no manual setup is needed there —
see [Build the Tauri editor](#build-the-tauri-editor). The steps below are for
running the editor server directly (e.g. `pnpm dev` in WSL), where nothing
launches Chrome automatically.

If you run the editor server in WSL but want to see and interact with a Windows
Chrome window for bot checks, launch Chrome on Windows with remote debugging
enabled and point the server at it. The scraper reads the current HTML from the
already open tab whose URL matches the requested note URL.

1. Start Chrome on Windows with a dedicated profile:

   ```powershell
   chrome.exe --remote-debugging-port=9222 --remote-debugging-address=0.0.0.0 --user-data-dir="C:\temp\noteharbor-cdp"
   ```

2. Verify the CDP endpoint is up:

   ```text
   http://localhost:9222/json/version
   ```

3. Start the editor server in WSL. By default it uses `http://localhost:9222`:

   ```bash
   pnpm dev
   ```

To override the CDP URL:

```bash
NOTE_HARBOR_BROWSER_CDP_URL=http://localhost:9222 pnpm dev
```

If `localhost:9222` is not reachable from WSL, use the Windows host IP instead.
In many WSL setups this is the `nameserver` value from `/etc/resolv.conf`.

Workflow:

1. Open the target note page manually in the CDP browser.
2. Solve any challenge manually.
3. Trigger scrape or preview in Note Harbor.
4. The server reads the current DOM from the matching open tab.

### Build the web editor and run the server

```bash
pnpm --filter editor_ui_react build
NOTE_HARBOR_SERVE_WEB_DIST=true cargo run -p editor_server_rust
```

This serves `apps/editor/ui-react/dist` from the Rust server.

### Build the Tauri editor

```bash
pnpm --filter editor_desktop_tauri build
```

The Tauri package:

- builds the React UI
- embeds the Rust server and built web app
- bundles the current `data/` directory
- copies bundled data into the user-data folder when the packaged app is newer

On Windows and macOS, the packaged app launches its own CDP-enabled Chrome
automatically when you use Auto Populate, so no manual CDP setup is needed for
scraping there. See `NOTE_HARBOR_CHROME_PATH` in
[Environment variables](#environment-variables) if Chrome isn't found at its
standard install location.

For Windows artifacts, build on Windows:

```bash
pnpm build:editor:tauri:windows
```

For Linux artifacts:

```bash
pnpm build:editor:tauri:linux
```

For macOS artifacts (`.app` and `.dmg`), build on macOS:

```bash
pnpm build:editor:tauri:macos
```

For macOS artifacts (`.app` and `.dmg`), build on macOS:

```bash
pnpm build:editor:tauri:macos
```

### Run the Flutter viewer locally

```bash
pnpm dev:viewer:flutter
```

This runs the native Flutter viewer on the default connected device/emulator.

### Build the Flutter viewer app

Build the native viewer app, then import a `.zip` archive exported from the
editor on first launch:

```bash
pnpm build:viewer:flutter:windows
```

For iOS builds:

```bash
pnpm build:viewer:flutter:ios
```

### Environment variables

Set these environment variables to override defaults.

- `HOST` (default `127.0.0.1`): API bind host
- `PORT` (default `3002`): API bind port; an explicitly set value fails instead
  of falling back when taken
- `NOTE_HARBOR_API_PORT` (default `PORT` or `3002`): Vite dev `/api` proxy
  target port
- `NOTE_HARBOR_WRITE_GATE_TIMEOUT_MS` (default `5000`): How long a mutating
  request waits for another Editor instance before answering `409`
- `NOTE_HARBOR_BROWSER_CDP_URL` (default `http://localhost:9222`): CDP endpoint
  for the browser that already has the target page open
- `NOTE_HARBOR_DATA_DIR` (default `data`): Root data directory containing
  `banknotes.db` and `images/`
- `NOTE_HARBOR_WEB_DIST_DIR` (default `apps/editor/ui-react/dist`): Static web
  build served by the Rust server
- `NOTE_HARBOR_SERVE_WEB_DIST` (default `false`): Enables serving the built web
  app from the Rust server

The desktop (Tauri) app additionally reads these from its own process
environment, not from `.env`:

- `NOTE_HARBOR_CHROME_PATH` (default _(auto-detected)_): Overrides the Chrome
  executable path used when launching the scrape browser, if it isn't found at
  the standard install location

---

## Data Model

SQLite lives at `data/banknotes.db` by default and is created automatically.

### `collections`

Notes support multiple, independent collections (separate archives within one
database). A single collection is marked as the default and is used whenever a
request doesn't target a specific collection.

- `id` (INTEGER PK): Auto-increment
- `name` (TEXT): Unique, case-insensitive
- `is_default` (INTEGER): `1` for the default collection; at most one row can
  have this set
- `display_order` (INTEGER): Manual ordering; new collections append, and
  marking a default does not re-sort
- `created_at` (TEXT): SQLite datetime
- `updated_at` (TEXT): SQLite datetime

### `banknotes`

- `id` (INTEGER PK): Auto-increment
- `collection_id` (INTEGER): FK to `collections.id`, cascades on delete
- `display_order` (INTEGER): Default table/slideshow ordering
- `denomination` (TEXT): Display label
- `issue_date` (TEXT): Free-form date text
- `catalog_number` (TEXT): Catalog identifier
- `grading_company` (TEXT): e.g. `PMG`, `TQG`
- `grade` (TEXT): e.g. `65 EPQ`
- `watermark` (TEXT): Watermark description
- `serial` (TEXT): Serial number
- `url` (TEXT): External grading/source URL
- `notes` (TEXT): User notes
- `scraped_data` (TEXT): JSON object
- `images` (TEXT): JSON array of stored images
- `created_at` (TEXT): SQLite datetime
- `updated_at` (TEXT): SQLite datetime

`scrape_status` and `scrape_error` are retired. An existing editor database may
still carry them, but exported archives omit them, and import accepts archives
both with and without them.

There is no unique `(catalog_number, serial)` constraint anymore. CSV import
matches existing notes by URL first, then by company/catalog/serial, then by a
broader normalized identity.

### `tags` and `banknote_tags`

Tags are stored separately (scoped to a `collection_id`, unique per collection
case-insensitively) and linked many-to-many through `banknote_tags`.

### `categories`

The workspace's shared Category labels. A Showcase places a label by reference,
so renaming a label updates every Showcase that places it; labels are never
deleted.

- `id` (INTEGER PK): Auto-increment
- `name` (TEXT): Unique, case-insensitive
- `created_at` (TEXT): SQLite datetime
- `updated_at` (TEXT): SQLite datetime

### `showcases`

A named presentation tree.

- `id` (INTEGER PK): Auto-increment
- `name` (TEXT): Unique, case-insensitive
- `display_order` (INTEGER): Sidebar/creation order; new showcases append
- `created_at` (TEXT): SQLite datetime
- `updated_at` (TEXT): SQLite datetime

### `showcase_nodes`

One self-referential ordered tree per Showcase (see
[ADR 0001](docs/adr/0001-showcase-node-tree.md)). Each row is a Category
Placement, a Grouping, a note, or a catalog entry (placeholder), distinguished
by `node_type`; `position` orders the children of one parent.

- `id` (INTEGER PK): Auto-increment
- `showcase_id` (INTEGER): FK to `showcases.id`, cascades on delete
- `parent_node_id` (INTEGER): FK to `showcase_nodes.id`, cascades on delete;
  null for a top-level Category Placement
- `node_type` (TEXT): `category`, `grouping`, `note`, or `catalog_entry`
- `category_id` (INTEGER): FK to `categories.id` for a Category Placement; at
  most one per `(showcase_id, category_id)`
- `name` (TEXT): A Grouping's local name (a Category reads its label's name)
- `note_id` (INTEGER): FK to `banknotes.id` for a note node, cascades on delete
- `cover_note_id` (INTEGER): A Grouping's manual cover Note; FK to
  `banknotes.id`, set to null when the Note is deleted
- `catalog_number` (TEXT): A catalog entry's own Catalog value
- `denomination` (TEXT): A catalog entry's own denomination
- `issue_date` (TEXT): A catalog entry's own issue date
- `source` (TEXT): A catalog entry's own source
- `notes` (TEXT): A catalog entry's own free-text reminder, never a library
  Note's notes
- `position` (INTEGER): Order among the parent's children
- `created_at` (TEXT): SQLite datetime
- `updated_at` (TEXT): SQLite datetime

---

## API Reference

Notes, tags, and CSV import are scoped per collection.
`GET/POST/PUT/DELETE /api/notes`, `/api/tags`, and `/api/import` operate on the
default collection. To target a specific collection, use the
`/api/collections/:collectionId/...` prefixed equivalents instead (same routes,
same request/response shapes).

### Collections

```text
GET /api/collections
-> {
     collections: [
       { id, name, is_default, display_order, note_count, created_at,
         updated_at },
       ...
     ]
   }

POST /api/collections
Body: { name }
-> 201 { collection }

POST /api/collections/reorder
Body: { ids: [id, ...] }   // every collection, in the new order
-> { collections }

PUT /api/collections/:collectionId
Body: { name }
-> { collection }

PUT /api/collections/:collectionId/default
-> { collection }

DELETE /api/collections/:collectionId
-> { success: true }
```

Deleting a collection deletes its notes and tags. If it was the default, another
remaining collection is promoted to default.

### Health

```text
GET /api/health
-> { ok: true }
```

### Notes

```text
GET /api/notes
-> { notes: [NoteWithTags, ...] }

POST /api/notes
Content-Type: application/json or multipart/form-data
Body: {
  denomination,
  issue_date,
  catalog_number,
  grading_company,
  grade,
  watermark,
  serial,
  url,
  notes,
  owned: false, // library-wide; omitted on create means unowned
  tags: ["tag1", "tag2"],
  image_front_full?,
  image_front_thumbnail?,
  image_back_full?,
  image_back_thumbnail?
}
-> 201 { note: NoteWithTags }

POST /api/notes/reorder
Body: { ids: [number, ...] }
-> { notes: [NoteWithTags, ...] }

GET /api/notes/:id
-> { note: NoteWithTags }
-> 404 if not found

PUT /api/notes/:id
Content-Type: application/json or multipart/form-data
-> { note: NoteWithTags }

DELETE /api/notes/:id
-> { success: true }

POST /api/notes/:id/move
Body: {
  target_collection_id,
  position_mode: "start" | "end" | "before" | "after",
  position_reference_id? // required for "before" / "after"
}
-> { note: NoteWithTags }

POST /api/collections/:collectionId/notes/move
Body: {
  note_ids: [number, ...],
  target_collection_id,
  position_mode: "start" | "end" | "before" | "after",
  position_reference_id? // required for "before" / "after"
}
-> { notes: [NoteWithTags, ...] }
// One transaction: a bad id or position moves nothing; each note once.
// Scoped route only; `note_ids` keeps the caller's order.

POST /api/collections/:collectionId/notes/tags
Body: {
  note_ids: [number, ...],
  add: ["tag1", ...],
  remove: ["tag2", ...]
}
-> { notes: [NoteWithTags, ...] }
// One transaction, all-or-nothing: unknown/foreign ids are 404, duplicate
// ids, the same tag in both lists, or two empty lists are 400. `add` finds
// or creates in the collection's scope; `remove` drops only the link.
// Scoped route only; the answer follows `note_ids` order.

POST /api/collections/:collectionId/notes/ownership
Body: {
  note_ids: [number, ...],
  owned: boolean
}
-> { notes: [NoteWithTags, ...] }
// One transaction, all-or-nothing: unknown/foreign ids are 404, an empty
// list or a missing/non-boolean `owned` is 400. `owned` is the Note's
// library-wide flag, so the change applies wherever the Note appears.
// Scoped route only; the answer follows `note_ids` order.
```

`NoteWithTags` includes the banknote fields plus `tags: [{ id, name }]`, parsed
`images`, and parsed `scraped_data`.

### Tags

```text
GET /api/tags
-> { tags: [{ id, name }, ...] }

GET /api/tags/suggestions
-> { tags: [{ id, name }, ...] }
```

### Showcases

A Showcase is a presentation tree of Category Placements, Groupings, and notes
(see [ADR 0001](docs/adr/0001-showcase-node-tree.md)). `GET /api/showcases`
includes a `note_count` per showcase and the `category_ids` of the labels it
places.

```text
GET /api/showcases
-> {
     showcases: [
       { id, name, display_order, note_count, created_at, updated_at,
         category_ids },
       ...
     ]
   }

POST /api/showcases
Body: { name? }
// omitted name gets a unique default ("Showcase", "Showcase 2", …)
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
// nested, ordered by position then id

POST /api/showcases/:showcaseId/nodes
Body: { type: "category", category_id } | { type: "category", name }
    | { type: "grouping", parent_id, name }
    | { type: "notes", parent_id, note_ids: [id, ...] }
-> 201 { node }   // category / grouping
-> 201 { nodes }  // notes batch, in the requested order

PUT /api/nodes/order
Body: { showcase_id, parent_node_id, node_ids: [id, ...] }
// parent_node_id null = top level; must be a full permutation
-> { nodes }

PUT /api/nodes/:nodeId
Body: { name? }                     // a Grouping's name, or a
                                    // Category Placement's label
    | { cover_note_id: id | null }  // set / clear a Grouping's manual cover
-> { node }   // for a Category Placement, name sets this Showcase's label:
              // reusing a pool name adopts that label, a new name creates one,
              // and the label left behind is pruned when it has no placements.

POST /api/nodes/:nodeId/duplicate
Body: { showcase_id, parent_id? }
-> 201 { node }   // copies a Category Placement or Grouping subtree into another
                  // Showcase: notes are referenced and the source stays put.
                  // A Category stays top-level (no parent_id), reuses the pool
                  // label, and appends after the target's last top-level
                  // Category. A Grouping requires parent_id — a Category
                  // Placement or Grouping in the target Showcase — and appends
                  // after that parent's last child. Notes and Catalog entries
                  // are not duplicate sources or parents.

DELETE /api/nodes/:nodeId
-> { success: true }
// removes the node and its subtree; a Category label stays in the pool
```

`ShowcaseNode` is:

```text
{ id, node_type, name, category_id, parent_node_id, note_id, cover_note_id,
  position, note, cover_note, children: [ShowcaseNode, ...] }
```

where `note` is the referenced note for a note node and `cover_note` is the
manual cover for a Grouping.

### Categories

The shared Category label pool. Creating a name that already exists (ignoring
case) returns the existing label.

A Showcase changes the label on its own Category Placement through
`PUT /api/nodes/:nodeId`; that affects only that Showcase.
`PUT /api/categories/:id` renames the label itself everywhere it is placed, and
refuses a name another label already holds.

```text
GET /api/categories
-> { categories: [{ id, name, created_at, updated_at }, ...] }

POST /api/categories
Body: { name }
-> 201 { category }

PUT /api/categories/:id
Body: { name }
-> { category }
```

### Operations

```text
GET /api/operations/status
-> {
     currentOperation:
       "idle" | "importing_csv" | "importing_archive" |
       "exporting_archive" | "clearing_data" | "scraping",
     isBusy: boolean,
     startedAt: string | null,
     details: object | null
   }
```

### CSV Import

```text
POST /api/import
Content-Type: multipart/form-data
Body: file (CSV) or csv_text (plain text field)
-> { imported, updated, deleted, ignored, total, ordered }
```

Current CSV mapping is positional:

- Denomination
- Date
- Catalog no
- Grading company
- Grade
- Watermark
- Serial
- URL
- Tags
- Notes

Notes about CSV import:

- header rows matching `Denomination` and `Catalog no` are skipped
- rows after a line beginning with `Ignore after this line` are ignored
- empty or non-banknote rows are counted as ignored
- existing notes may be updated in place
- notes missing from the imported ordered set are deleted
- imported rows also define the resulting `display_order`

### Archive Import and Export

```text
GET /api/archive/export?collectionIds=1,2
-> downloads noteharbor-archive-YYYY-MM-DD.zip

POST /api/archive/import
Content-Type: multipart/form-data
Body: file (.zip)
-> { success: true, currentOperation: "idle" }

DELETE /api/archive/data
-> { success: true, currentOperation: "idle" }
```

`collectionIds` is optional; omit it to export every collection. The archive
contains `banknotes.db` (with its `collections` rows) plus `images/`. Importing
an archive replaces the current data directory.

### Scraping

```text
POST /api/scrape/preview
Body: { url, timeoutMs? }
-> { scraped_data, images: [{ type, variant, sourceUrl }] }
```

Autopopulate in the Note editor calls this to fill a note from a grading company
URL. Supported sources currently include PMG, PCGS, and TQG.

---

## Scraping Architecture

```text
POST /api/scrape/preview (server-rust)
    |
    | read matching open tab over CDP (chromiumoxide attach)
    v
grading-company parsers (PMG, PCGS, TQG in src/scrape/parsers.rs)
    |
    | parse details + image source URLs
    v
Note editor autopopulate
```

### CDP attach flow

The server reads the current HTML from a matching open tab on a CDP-connected
browser (default `http://localhost:9222`).

- `timeoutMs` (default `45000`): Navigation budget; the content-readiness wait
  draws from the same deadline (clamped to 5–120 s)
- `cdpUrl` (default `http://localhost:9222` in the route): CDP endpoint for the
  browser that already has the page open

The server reuses the last open tab whose URL matches the requested URL
(ignoring `#fragment` and one trailing `/`), falling back to the last tab
showing the same graded note when the URLs differ only by site embellishments
(e.g. PMG's appended `/<grade>` segment), and only opens a new tab when no tab
matches. The reused or new tab is activated via CDP and the Chrome OS window is
raised best-effort so bot checks are visible.

After the navigation settles (or immediately for a reused tab) the server polls
the page every 300 ms until it carries the marker the site's parser reads —
`certlookup-wrapper` for PMG, the embedded `certNo:` literal for PCGS,
`query_wrap` for TQG — for up to 15 s. This replaces a fixed 2 s settle, so a
cold browser start waits for the real page instead of reading a half-rendered
one and reporting "no fields were found". A page that never becomes parseable
still answers with whatever it had once the budget runs out.

### Adding a new scraper

1. Add a new `parse_*` parser in `apps/editor/server-rust/src/scrape/parsers.rs`
   alongside `parse_pmg` / `parse_pcgs` / `parse_tqg`.
2. Register it in `scraper_for_note()` in the same file.

---

## UI Screens

### Notes Table (`/catalog/banknotes`)

Primary editor screen with:

- filterable and sortable table view: a field picker plus a value field where
  Enter commits a chip and clears every earlier chip; `Shift+Enter` or the
  field's mode control latches Add instead (same field then ORs, different
  fields AND), a range such as `22-25` or `M1-M8` expands into one chip per
  value, tag suggestions in the Tags field, matched text marked in the row, and
  a "+N" overflow popover for rows with many tags
- transient find bar (`Ctrl/Cmd+F` or the rail's Find button) that walks matches
  in the current filtered and sorted view with Enter / Shift+Enter or F3 /
  Shift+F3, without changing filters, sort, selection or the URL; when filters
  hide every match it offers to search all notes
- thumbnail previews
- bulk selection, delete, and move to another collection (selection bar or a
  row's actions menu)
- drag-and-drop manual reordering in the default view
- inline create/edit overlay
- slideshow launch by clicking a row
- collection switcher (create, rename, delete, and set default collection)
- row-level keyboard shortcuts (`e` edit, `d` delete, `c` copy, `a` add) plus
  table/slideshow navigation shortcuts — press `?` for the full list

### All Notes (`/catalog/all-notes`)

A read-only union of every collection's notes in one table, reached from the
first row of the sidebar's Catalog group:

- the Table screen's card, sticky header, virtualized rows, custom vertical
  scrollbar, filter chips, Find bar and Columns picker, with editing-only
  options (selection, bulk actions, drag reorder, row actions) omitted
- one row per note across collections, with a sticky Collection column
- the Table screen's filter chips, with the `Catalog` field selected by default,
  plus a collection picker, a `Reset view` action, and a `Clear filters`
  recovery in the empty state
- sortable headers, including Collection in sidebar order
- filter, collection and sort state in the URL, so Back from a note restores the
  same view
- keyboard row navigation and `Enter` to open the note in an All notes slideshow
  over the current filtered and sorted view; `Esc` returns to the table
- a result count that reports both the visible notes and the number of
  collections in the library

The screen stays read-only: selection, bulk actions, drag reorder and inline
editing remain on the Table screen, where a collection's order and tag scope
make them meaningful.

### Import and Export (`/catalog/import-export`)

Handles:

- CSV file import
- pasted CSV text import
- archive export, with a per-collection selector
- full archive import
- deleting current app data

In the desktop app, **Download archive** asks the operating system for a
destination first — the dialog suggests `noteharbor-archive-YYYY-MM-DD.zip` in
the downloads folder (documents, then home, when that folder is missing) — and
writes the zip straight to the chosen path, adding `.zip` when the name has no
extension. Dismissing it exports nothing. The web build keeps the browser
download.

### Edit (`/catalog/notes/:id/edit`)

Direct route for editing or reviewing one note outside the overlay flow.

### Showcases (`/portfolio/showcases/:id/view`)

One always-editable canvas. There is no draft or Save/Cancel: adds, renames,
removals, cover choices, and drag reorders write immediately. The retired
`/edit` URL redirects to the same view.

- The drill is URL-synced: the current Grouping is `?node=<nodeId>` (the root
  has no parameter), so Back and shared links work. A bare
  `/portfolio/showcases/:id` URL redirects to the view with the query kept.
- Every card is draggable onto another to reorder its level. Each card also has
  a `⋯` menu: add a note, grouping, or placeholder after it; rename/remove a
  grouping; set or clear a cover; swap a note card for another library note, or
  fill a placeholder with one.
- Categories render expanded at the root; Groupings still drill to show their
  direct children.
- The `+ Add` tile opens one dialog with Notes, Placeholder, and Grouping tabs.
- A Placeholder is a planned card: it carries catalog metadata and its own
  free-text Notes, never a library Note. Picking a note turns the same card into
  that note in place, preserving order.
- A view toolbar carries the ownership filters, the owned meter, the card layout
  (Library label / Auction rail), photo size (Small / Medium / Large), and
  Slideshow. The layout and size are remembered per browser, and the toolbar
  keeps its controls in the same slots on an empty Showcase.
- The header shows the showcase total note count or the catalog
  owned/seen/unseen summary.

### Viewer Apps

The Flutter viewer (`apps/viewer/flutter`) is the read-only viewer. It starts
empty, imports editor archives containing `banknotes.db` plus `images/`, then
shows a searchable notes table and slideshow/lightbox using imported local
files.

---

## License

[MIT](./LICENSE)
