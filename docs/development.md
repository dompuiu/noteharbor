# Development workflow

## Worktrees and local data

`data/` is ignored by Git. `pnpm install` runs `scripts/install-hooks.js` and
sets `core.hooksPath` to `.githooks`. The path is relative to each worktree
root, so every checkout uses its own committed hooks. Re-run the installer with:

```bash
node scripts/install-hooks.js
```

The `.githooks/post-checkout` hook links the primary checkout's `data/`
directory into a new worktree and runs `pnpm install --frozen-lockfile` there
when dependencies are missing. The primary checkout must already have a
`data/` directory.

Several editor instances can share the same `data/`. Mutating requests take a
cross-process write gate, so writes serialize and reads stay parallel. The gate
is local to one machine. Do not point editors on different computers at one
synced folder.

## Development server

```bash
pnpm dev
```

This starts:

- the Rust API on `http://127.0.0.1:3002`, or on an ephemeral port when 3002
  is taken
- Vite on `http://localhost:5173`, or the next free port, with `/api` proxied
  to the port the API bound, serving the default Solid UI (`--ui react` or
  `NOTE_HARBOR_UI=react` selects the opt-in React app)

`scripts/development.js` reads the bound port from the server output and
passes it to Vite as `NOTE_HARBOR_API_PORT`, so parallel worktrees do not fight
over ports.
A mutating request that loses the write gate answers `409` until the other
instance's write finishes.

## Commit gates

The pre-commit hook reads `scripts/gates.js` and runs the gates selected by the
staged paths:

- Cargo and cargo-deny for Rust files and dependency files
- oxlint, tsc, dependency-cruiser, Knip, and vitest for UI files
- `flutter analyze` and `flutter test` for Dart files
- oxlint, tsc, and `vitest` for `scripts/`
- markdownlint for Markdown
- stylelint for CSS
- jscpd for Rust, UI, and Dart source

The `format:staged` gate runs Oxfmt and re-stages formatting changes. A
stylesheet commit, or a JSON file outside the UI inputs, is formatted without
the UI suite.

The repository installs these tools:

- Cargo and `cargo-deny` 0.22 or newer
- pnpm dependencies installed with `pnpm install`
- Flutter on `PATH` for viewer gates
- WebKitGTK, GTK 3, and DBus development packages on Linux for Tauri builds

The Rust gate reports the `apt install` command on Linux when a Tauri package
is missing.

### UI checks

`pnpm lint:editor:ui:dead` runs Knip on the default Solid workspace and fails
on unused files, exports, types, and dependencies. The Solid workspace uses
`@solidjs/router` for its routes. `pnpm lint:editor:ui:arch` runs
dependency-cruiser on the Solid app with rules in
`scripts/dependency-cruiser-rules.js` and
`scripts/dependency-cruiser-solid.js`. It checks cycles, imports outside
`src`, cross-app imports, and layer boundaries, including type-only imports.
The workspace uses TypeScript 7.1 or newer because dependency-cruiser reads the
compiler API that TypeScript 7.0 lacks.

`pnpm lint:editor:ui:oxlint` runs one shared `.oxlintrc.json` over the Solid
app. The shared rules cover ESLint, Oxc, TypeScript, jsx-a11y, import, unicorn,
and vitest. Two overrides scope the framework rules: `apps/editor/ui-react/**`
enables the React plugin and React Compiler rules, and
`apps/editor/ui-solid/**` loads `eslint-plugin-solid` with
`settings.solid.version = 2` and explicitly listed Solid 2 rules. React rules
never run on the Solid app and Solid rules never run on the React app. Solid is
the default (`NOTE_HARBOR_UI=react` or `--ui react` selects React). Automatic
checks cover Solid only; React checks and tests run on demand:

```bash
pnpm check:editor:ui:react
pnpm test:editor:ui:react
pnpm test:editor:ui:react:cov
```

See the [Solid parity report](solid-parity.md).

`pnpm lint:docs` checks tracked Markdown with Oxfmt and markdownlint.
`pnpm lint:docs -- --staged` checks staged Markdown blobs in the index.
`pnpm fix:docs` applies automatic fixes to tracked files and leaves them
unstaged.

`pnpm lint:css` checks tracked CSS with Stylelint using
`scripts/stylelint-config.js`; Oxfmt still owns CSS formatting.
`pnpm lint:css -- --staged` checks staged CSS blobs in the index.

`pnpm lint:dup` runs jscpd on React and Solid TypeScript and TSX source, Rust
server source, and Flutter viewer library source. Cross-app clones between the
two editor UIs count against the same 0.57% threshold. The Solid app ports
TypeScript logic, markup, and styles from React; shared parity blocks carry
jscpd ignore comments with reasons. It ignores tests, test helpers, and blocks
under 100 tokens, and writes a JSON report to `.jscpd/jscpd-report.json`.

### Dependency audit

Unused-dependency audits run by hand when dependencies change; they are not
commit gates. `pnpm audit:deps` runs both:

```bash
pnpm audit:deps:rust
pnpm audit:deps:viewer
```

`pnpm audit:deps:rust` runs `cargo machete` over the Cargo workspace. Install it
with `cargo binstall cargo-machete` when it is missing.
`pnpm audit:deps:viewer` runs `dependency_validator` in `apps/viewer/flutter`.
Its `dart_dependency_validator.yaml` ignores `sqlite3_flutter_libs` because that
package only bundles the native SQLite libraries.

Knip covers the TypeScript workspaces. `knip.jsonc` ignores
`stylelint-config-standard` because `scripts/stylelint-config.js` extends it
and Knip does not trace Stylelint's `extends` field.

`pnpm update:deps` updates pnpm, Cargo, and Flutter dependencies and ends with
`cargo fetch` so the offline `lint:editor:rust:deps` gate finds the new crates.

### Gate drill

`pnpm gate:drill <case>` changes one file and stages it so the commit hook
stops at the named gate. `pnpm gate:drill` lists the cases. After trying the
commit, run `pnpm gate:drill reset` to restore the original bytes and unstage
that file. If a format-only case commits, drop that commit yourself.

| Case           | Breaks                       | Expect |
| -------------- | ---------------------------- | ------ |
| `rust-fmt`     | rustfmt                      | refuse |
| `rust-clippy`  | clippy                       | refuse |
| `rust-test`    | Rust tests                   | refuse |
| `rust-deps`    | cargo-deny licence allowlist | refuse |
| `ts-lint`      | UI oxlint                    | refuse |
| `ts-tsc`       | UI typecheck                 | refuse |
| `ts-arch`      | dependency-cruiser           | refuse |
| `ts-dead`      | Knip                         | refuse |
| `ts-test`      | vitest                       | refuse |
| `viewer-lint`  | flutter analyze              | refuse |
| `viewer-test`  | flutter test                 | refuse |
| `scripts-lint` | scripts oxlint               | refuse |
| `scripts-tsc`  | scripts tsc                  | refuse |
| `scripts-test` | scripts `vitest` suite       | refuse |
| `md-lint`      | markdownlint                 | refuse |
| `css-lint`     | stylelint                    | refuse |
| `json-format`  | Oxfmt parse error            | refuse |
| `css-format`   | Oxfmt CSS spacing            | commit |
| `md-format`    | Oxfmt Markdown list markers  | commit |
| `dup`          | jscpd duplication threshold  | refuse |

The two format-only cases commit because `format:staged` rewrites and
re-stages the file.

## Rust build cache

The Rust gate uses sccache 0.21.0 or newer from `PATH` or from the cached
binary installed by `pnpm setup:sccache`. The cached binary lives at
`~/.cache/noteharbor/bin/sccache` on Linux and macOS, or
`%LOCALAPPDATA%\noteharbor\bin\sccache.exe` on Windows. When neither is usable,
the gate runs the setup script once and falls back when the download fails.
`pnpm setup:sccache` installs the pinned release for the current platform and
architecture when the cached binary is missing or unusable and checks its
SHA-256 before installing it.

With sccache active, the gate sets `RUSTC_WRAPPER` to the sccache binary,
points `SCCACHE_DIR` at `~/.cache/noteharbor/sccache` on Linux and macOS or
`%LOCALAPPDATA%\noteharbor\sccache` on Windows, and sets `SCCACHE_BASEDIRS` to
the worktree root so cache entries cross worktrees. It sets
`SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS` to
`CARGO_MANIFEST_DIR,CARGO_MANIFEST_PATH` so crates that bake in an absolute
manifest path stay per worktree. It sets `SCCACHE_ALLOW_INCREMENTAL=cache`,
ignores `CARGO_TARGET_DIR` and `NOTE_HARBOR_CARGO_TARGET`, and leaves
`CARGO_INCREMENTAL` unset. Each worktree keeps its own `target` directory with
incremental compilation enabled and no workspace clean. sccache caches
clippy-driver calls and rustc rlibs. Crates that link, including binaries, test
binaries, and proc macros, still recompile in each worktree.

`NOTE_HARBOR_SCCACHE_DIR` overrides a pre-set `SCCACHE_DIR`, which overrides
the platform default. `NOTE_HARBOR_SCCACHE_BIN` overrides the binary path.
`node scripts/cargo-cache.js --print-sccache` prints the cache directory.

Without sccache 0.21.0 or newer, or when setup fails, the gate falls back to
one shared target directory across worktrees:
`~/.cache/noteharbor/cargo-target` on Linux and macOS, or
`%LOCALAPPDATA%\noteharbor\cargo-target` on Windows.
`NOTE_HARBOR_CARGO_TARGET` overrides a pre-set `CARGO_TARGET_DIR`, which
overrides the platform default. `node scripts/cargo-cache.js --print` prints
the directory. Every fallback gate run removes and rebuilds the workspace
crates because cargo keys their artifacts by name and version and would
otherwise reuse another worktree's test binaries. Deleting either cache affects
every worktree using it. `cargo run`, `tauri dev`, and rust-analyzer keep using
the worktree's own `target`.

## Coverage gates

Rust coverage runs outside the pre-commit hook because an instrumented build
needs its own target directory:

```bash
pnpm test:editor:rust:cov
pnpm test:editor:rust:cov:status
pnpm clean:editor:rust:cov
```

`test:editor:rust:cov` fails below the absolute floors and when a row falls
more than 0.5 points below `scripts/coverage-baseline.json`. A green run raises
the rows in that file and writes `target/coverage-stamp.json`.
`test:editor:rust:cov:status` compares the stamp with the current Rust tree.
Each worktree gets its own instrumented target under `coverage/` in the gate
cache so parallel runs do not merge profiles.

Each editor UI app has its own coverage gate; Solid is the default:

```bash
pnpm test:editor:ui:cov
pnpm test:editor:ui:cov:status
pnpm clean:editor:ui:cov
pnpm test:editor:ui:react:cov
pnpm test:editor:ui:react:cov:status
pnpm clean:editor:ui:react:cov
```

`test:editor:ui:cov` runs `vitest run --coverage` in `apps/editor/ui-solid`
against `scripts/ui-solid-coverage-baseline.json`.
`test:editor:ui:react:cov` runs the same check for `apps/editor/ui-react`
against `scripts/ui-coverage-baseline.json`. Both fail below their absolute
floors or when a row falls more than 0.5 points below baseline, raise rows on a
green run, write a per-app stamp under `target/`, and keep reports under
`target/`. Floors and exemptions live in `scripts/check-ui-cov-config.js`; React
keeps its existing floors and baseline. Never lower a floor or widen an
exemption to make a run pass.

The pre-push hook runs the Rust gate when pushed commits touch
`apps/editor/server-rust/`, `Cargo.toml`, or `Cargo.lock`. It runs the UI gate
when they touch `apps/editor/ui-solid/`, `pnpm-lock.yaml`, or the root
`package.json`. React coverage is opt-in only and runs when requested by hand.
Rust runs first. Each gate tries its status command first and skips the full
run when the stamp matches. The stamp hashes the working tree, so the hook
trusts it only when every pushed commit is HEAD and that gate's working tree is
clean. Otherwise it runs the full suite for any matching push. Tag pushes and
branch deletes skip. `SKIP_COV=1 git push` skips coverage and still pushes.
`git push --no-verify` bypasses all hooks. A cold Rust instrumented run compiles
every dependency and takes minutes.

## Tauri builds and desktop Chrome

The Tauri package builds the selected UI (Solid by default), embeds the Rust
server, and ships the UI once as the `web-dist` resource. `build.frontendDist`
is an empty file list so Tauri embeds no second UI copy in the exe; the window
loads the embedded server URL and the server serves `web-dist`.
`NOTE_HARBOR_UI=react` or `--ui react` selects the opt-in React app and the
`tauri.react.conf.json` config override. The shell
copies a bundled data directory into the app data folder when its database is
newer. When Auto Populate needs a browser and the configured CDP endpoint is
not reachable, the shared Rust server launches a CDP-enabled Chrome/Chromium
with the dedicated `noteharbor-cdp` profile. This works in the packaged app and
in `pnpm dev`, on Windows, macOS, Linux, and WSL. On Linux the server checks
`/usr/bin/google-chrome`, `/usr/bin/google-chrome-stable`, `/usr/bin/chromium`,
`/usr/bin/chromium-browser`, `/opt/google/chrome/chrome`, and
`/snap/bin/chromium`; on WSL it falls back to Chrome installed on Windows via
`/mnt/c`. Set `NOTE_HARBOR_CHROME_PATH` when the executable is elsewhere. The
manual CDP setup below still works as an alternative.

For Windows artifacts, build on Windows:

```bash
pnpm build:editor:tauri:windows
```

For Linux artifacts, build on Linux:

```bash
pnpm build:editor:tauri:linux
```

For macOS artifacts, build on macOS:

```bash
pnpm build:editor:tauri:macos
```

Add `--small` to any of these commands for a smaller desktop binary at the
cost of a longer build and slightly slower runtime code (`opt-level = "s"`,
thin LTO, `panic = "abort"`, stripped symbols). Without `--small` the build is
unchanged.

## Use a Windows Chrome from WSL

When the editor server runs in WSL, the launcher prefers a Linux Chrome or
Chromium inside the distro and falls back to Windows Chrome via `/mnt/c`
(`C:\Program Files\Google\Chrome\Application\chrome.exe` or the
`Program Files (x86)` path). The Windows executable is started with
`--remote-debugging-address=0.0.0.0` and the Windows profile directory
`C:\temp\noteharbor-cdp` so the distro can reach it; native launches bind
`127.0.0.1` only. Set `NOTE_HARBOR_CHROME_PATH=/mnt/c/.../chrome.exe` for a
non-standard Windows install. The server attaches to that browser and reads
the HTML from an open tab whose URL matches the requested note URL.

Start the editor server in WSL:

```bash
pnpm dev
```

Auto Populate now launches the browser when the CDP endpoint is unreachable.
To use a manually started Windows Chrome instead, launch it with a dedicated
profile:

```powershell
chrome.exe --remote-debugging-port=9222 --remote-debugging-address=0.0.0.0 --user-data-dir="C:\temp\noteharbor-cdp"
```

Verify the endpoint at `http://localhost:9222/json/version`. The server uses
`http://localhost:9222` by default; override it when needed:

```bash
NOTE_HARBOR_BROWSER_CDP_URL=http://localhost:9222 pnpm dev
```

If `localhost:9222` is not reachable from WSL, use the Windows host IP. On many
WSL setups this is the `nameserver` value in `/etc/resolv.conf`.

Workflow:

1. Let Auto Populate launch the browser, or open the target note page in the
   CDP browser.
2. Solve any challenge manually.
3. Trigger Auto Populate or preview in Note Harbor.
4. The server reads the current DOM from the matching open tab.
