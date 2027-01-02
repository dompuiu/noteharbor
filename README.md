# Note Harbor

Note Harbor is local collection software for managing and presenting banknote
archives. This monorepo contains the editable Note Harbor Editor and a
read-only Flutter Viewer that imports exported archives.

## Screenshots

![Note Harbor Editor and read-only Viewer showing the Seen in the wild collection](docs/screenshots/overview.png)

## Stack

- Editor backend: Rust, Axum, and SQLite through `rusqlite`
- Editor frontend: Solid 2 and `@solidjs/router` for the default app, plus an
  opt-in React app in `apps/editor/ui-react`, both built with Vite
- Desktop editor: Tauri 2 with the Rust server embedded
- Viewer: Flutter
- Scraping: Rust and `chromiumoxide`, attached over CDP to an existing browser
- Package manager: pnpm workspaces, pinned by `packageManager` in
  `package.json`

## Workspace layout

- `apps/editor/server-rust`: Axum server, SQLite schema, archive handling,
  scraping, and tests
- `apps/editor/ui-solid`: default Solid 2 editor UI
- `apps/editor/ui-react`: opt-in React editor UI kept for parity checks
- `apps/editor/desktop-tauri`: Tauri shell around the server and web build
- `apps/viewer/flutter`: read-only Flutter viewer

Local data lives in `data/` by default. It contains `banknotes.db` and
`images/`, and Git ignores it. `pnpm install` points Git at `.githooks/`.
`.githooks/post-checkout` links the primary checkout's `data/` into a new
worktree and installs dependencies there when they are missing. See
[Development](docs/development.md) for worktree setup and the shared write gate.

## Quick start

### Prerequisites

- Node.js 22 or newer
- pnpm, enabled with `corepack enable`
- Rust
- Flutter on `PATH` for viewer commands
- WebKitGTK, GTK 3, and DBus development packages on Linux for Tauri builds

### Install

```bash
pnpm install
```

Chrome or Chromium is required for scraping. The server launches a dedicated
`noteharbor-cdp` browser when Auto Populate needs one, or attaches to an
existing Chrome instance over CDP.

### Develop

```bash
pnpm dev
```

This starts the Rust API on `127.0.0.1:3002` and Vite on `localhost:5173` for
the default Solid app. When port 3002 is busy, the API binds an ephemeral port
and `scripts/development.js` passes the bound port to Vite for the `/api`
proxy. An explicitly set `PORT` fails instead of falling back when taken.

Select the opt-in React app instead with either form:

```bash
NOTE_HARBOR_UI=react pnpm dev
pnpm dev --ui react
```

`NOTE_HARBOR_UI=react` also selects the React app for `dev:editor:tauri`, the
`build:editor:tauri:*` commands, the Rust server's web dist, and the Tauri
shell when no explicit `NOTE_HARBOR_WEB_DIST_DIR` is set. Solid is the default
everywhere.

### Checks

```bash
pnpm check
```

`pnpm check` runs `format:check`, `lint`, and `test`. The scoped commands are:

```bash
pnpm lint
pnpm lint:apps
pnpm lint:editor
pnpm lint:editor:rust
pnpm lint:editor:rust:deps
pnpm lint:editor:ui
pnpm lint:editor:ui:arch
pnpm lint:editor:ui:dead
pnpm lint:viewer
pnpm lint:scripts
pnpm lint:scripts:tsc
pnpm lint:css
pnpm lint:docs
pnpm lint:dup

pnpm test
pnpm test:apps
pnpm test:editor
pnpm test:editor:rust
pnpm test:editor:ui
pnpm test:viewer
pnpm test:scripts
```

`pnpm audit:deps` runs the unused-dependency audits for Rust and the Flutter
viewer; see [Development](docs/development.md). `pnpm update:deps` updates
dependencies across pnpm, Cargo, and Flutter and fetches the updated Cargo
crates for the offline dependency gate.

`pnpm check`, `pnpm lint`, and `pnpm test` cover the Solid app only; React
checks and tests run on demand:

```bash
pnpm check:editor:ui:react
pnpm test:editor:ui:react
pnpm test:editor:ui:react:cov
```

`pnpm fix:docs` applies Oxfmt and markdownlint fixes to tracked Markdown.
`pnpm lint:docs -- --staged` checks the staged Markdown blobs, and
`pnpm lint:css -- --staged` checks staged CSS blobs with Stylelint; Oxfmt
formats CSS. The Rust gate uses sccache and falls back to a shared target
directory. See
[Development](docs/development.md) for cache paths, coverage gates, and the
commit gate drill.

### Build the editor

Build the default Solid web app and serve it from the Rust server:

```bash
pnpm --filter editor_ui_solid build
NOTE_HARBOR_SERVE_WEB_DIST=true cargo run -p editor_server_rust
```

Build and serve the opt-in React app:

```bash
pnpm --filter editor_ui_react build
NOTE_HARBOR_UI=react NOTE_HARBOR_SERVE_WEB_DIST=true cargo run -p editor_server_rust
```

`NOTE_HARBOR_WEB_DIST_DIR` still overrides the `NOTE_HARBOR_UI` choice, so an
explicit dist path wins over both defaults.

Build the Tauri package:

```bash
pnpm --filter editor_desktop_tauri build
```

Platform builds run on their target platform:

```bash
pnpm build:editor:tauri:windows
pnpm build:editor:tauri:linux
pnpm build:editor:tauri:macos
```

The Tauri package builds the selected UI (Solid by default), embeds the Rust
server, ships the UI once as the `web-dist` resource, and copies a bundled
data directory into the user data folder when its database is newer. Set
`NOTE_HARBOR_UI=react` or pass `--ui react` to the Tauri commands to build and
launch the React app with `src-tauri/tauri.react.conf.json`. See the
[Solid parity report](docs/solid-parity.md) for screen coverage, timing
instrumentation, and residual risks.

### Run and build the viewer

```bash
pnpm dev:viewer:flutter
pnpm build:viewer:flutter:windows
pnpm build:viewer:flutter:ios
```

The viewer starts empty and imports an editor archive on first launch.

### Use a Windows Chrome from WSL

Auto Populate launches a CDP-enabled Chrome/Chromium on Windows, macOS, Linux,
and WSL in both the packaged app and `pnpm dev`. On WSL, Windows Chrome under
`/mnt/c` is used when no Linux browser is installed; a manually started Chrome
or a custom CDP endpoint still works. See
[CDP setup in WSL](docs/development.md#use-a-windows-chrome-from-wsl).

## Environment variables

Server variables:

- `HOST`, default `127.0.0.1`: API bind address
- `PORT`, default `3002`: API bind port; an explicit value fails when taken
- `NOTE_HARBOR_API_PORT`: Vite `/api` proxy port; defaults to `PORT` or `3002`
- `NOTE_HARBOR_WRITE_GATE_TIMEOUT_MS`, default `5000`: wait time for another
  editor instance before a mutating request answers `409`
- `NOTE_HARBOR_BROWSER_CDP_URL`, default `http://localhost:9222`: CDP endpoint
  with the target page open
- `NOTE_HARBOR_CHROME_PATH`: Chrome or Chromium executable used to launch the
  scrape browser when it is not in a standard install location
- `NOTE_HARBOR_DATA_DIR`, default `data`: data root containing `banknotes.db`
  and `images/`
- `NOTE_HARBOR_UI`, default `solid`: selects `solid` or `react` for UI dev,
  builds, Tauri launch, and the server web dist default
- `NOTE_HARBOR_WEB_DIST_DIR`, default `apps/editor/ui-solid/dist` (or
  `apps/editor/ui-react/dist` when `NOTE_HARBOR_UI=react`): static web build
  directory
- `NOTE_HARBOR_SERVE_WEB_DIST`, default false: serve the built web app

## Reference

- [Data model](docs/data-model.md)
- [HTTP API](docs/api.md)
- [Editor screens](docs/editor-screens.md)
- [Development workflow](docs/development.md)
- [Solid parity report](docs/solid-parity.md)
- [Performance benchmark](docs/performance.md)
- [Domain vocabulary](CONTEXT.md)
- [Architecture decisions](docs/adr/)

## License

[MIT](./LICENSE)
