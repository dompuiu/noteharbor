# Agent instructions

## Agent skills

### Issue tracker

Issues live on the local `tsk` board in the `noteharbor` project; specs stay
markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage roles map to tsk statuses (`open`, `blocked`, `ready`, `done`+archived)
and category threads (`bug`, `enhancement`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See
`docs/agents/domain.md`.

## Commit hooks

`pnpm install` points `core.hooksPath` at `.githooks/`. `.githooks/pre-commit`
gates a commit by staged path and prints the scripts it runs and how to fix a
failure. Run `pnpm install` once per worktree before committing anything
outside Rust and TOML; the hook runs `format:staged` first to format and
re-stage the files Prettier parses, and for Markdown it then runs
`lint:docs -- --staged`. Fix failures instead of using
`git commit --no-verify`.

## Checks

`pnpm check` runs format, lint, and test. `pnpm lint` covers apps, scripts,
dependencies, docs, and duplication. `pnpm test:editor:rust:cov` and
`pnpm test:editor:ui:cov` stay outside it; see the `package.json` scripts,
`scripts/check-cov.js`, and `scripts/check-ui-cov.js` for what each does.
Scope lint/test with `pnpm lint:apps` / `pnpm test:apps` for both apps, or
`lint:editor`, `lint:viewer`, `lint:editor:rust`, `lint:editor:ui`,
`test:editor`, `test:viewer`, and deeper. The viewer commands need `flutter`.
`lint:editor:ui` runs oxlint, typecheck, `lint:arch` (dependency-cruiser),
and Knip on the React app. Knip reports its default dead-code and dependency
findings as errors, including unused files, exports, types, and dependencies;
add an ignore only with a written reason next to it. Fix a `lint:arch`
boundary violation by moving the import, and add an exception only with a
comment naming why.

Markdown uses 80-column wrapping and lists where a wide table would not fit.
`pnpm lint:docs` checks Prettier formatting and markdownlint, and `pnpm
fix:docs` rewrites files and needs re-staging. `pnpm check` starts with
`pnpm format:check`; `pnpm format` rewrites the whole tree.

## Rust build cache

`pnpm lint:editor:rust` and `pnpm test:editor:rust` run cargo through
`scripts/cargo-gate.js`. When sccache 0.21.0 or newer is on `PATH` or in the
cached binary from `pnpm setup:sccache`, the gate sets `RUSTC_WRAPPER` to the
binary, `SCCACHE_DIR` to `~/.cache/noteharbor/sccache` on Linux and macOS or
`%LOCALAPPDATA%\noteharbor\sccache` on Windows, and `SCCACHE_BASEDIRS` to the
worktree root, so each worktree keeps its own `./target` with incremental
compilation and sccache shares rustc outputs across worktrees. The sccache
path ignores `CARGO_TARGET_DIR` and `NOTE_HARBOR_CARGO_TARGET`. sccache caches
clippy-driver calls and rlibs; crates that link still rebuild per worktree.
If neither binary is usable, the gate runs the setup script once and a failed
download falls through to the fallback. `pnpm setup:sccache` installs the
pinned release into `~/.cache/noteharbor/bin/sccache` on Linux and macOS or
`%LOCALAPPDATA%\noteharbor\bin\sccache.exe` on Windows when that binary is
missing or unusable.
`NOTE_HARBOR_SCCACHE_DIR` overrides a pre-set `SCCACHE_DIR`, which overrides
the platform default, `NOTE_HARBOR_SCCACHE_BIN` overrides the binary path,
and `node scripts/cargo-cache.js --print-sccache` prints the cache result.
Without sccache 0.21.0 or newer, the gate falls back to a shared
`CARGO_TARGET_DIR`:
`~/.cache/noteharbor/cargo-target` on Linux and macOS,
`%LOCALAPPDATA%\noteharbor\cargo-target` on Windows. Worktrees wait on
cargo's build lock when two gates run at once. Each fallback gate run removes
the workspace members with `cargo clean -p` first: cargo keys their artifacts
by name and version, so without it a test could run another worktree's
binary. `NOTE_HARBOR_CARGO_TARGET` overrides a pre-set `CARGO_TARGET_DIR`,
which overrides the platform default; `node scripts/cargo-cache.js --print`
prints the result. Deleting either cache affects every worktree using it.
`cargo run`, `tauri dev`, and rust-analyzer still use the worktree's
`./target`.

## Rust coverage

Coverage runs at push, not at hand-off: `.githooks/pre-push` checks the pushed
commits and runs `pnpm test:editor:rust:cov` when they touch
`apps/editor/server-rust/`, `Cargo.toml`, or `Cargo.lock`. It tries
`pnpm test:editor:rust:cov:status` first and skips the full run when the stamp matches.
The stamp hashes the working tree, so the hook trusts it only when every
pushed commit is HEAD and the Rust working tree is clean; it also skips tag
pushes and branch deletes. `SKIP_COV=1 git push` prints a skip and bypasses
coverage; `git push --no-verify` bypasses the hook. A cold instrumented run
compiles every dependency and takes minutes. Run coverage yourself for an
earlier answer or when hooks are off. Coverage uses its own
instrumented target per worktree, under `coverage/<hash>` in the gate cache, so
parallel runs do not merge profiles. The module and per-file floors
and the baseline ratchet live in `scripts/check-cov.js`; never lower a floor
or widen an exemption to make a run pass — add the tests or report the gap.
`pnpm test:editor:rust:cov:status` checks whether the last green run still
matches the tree; `pnpm clean:editor:rust:cov` reclaims the space.

## UI coverage

UI coverage runs at push too: `.githooks/pre-push` checks the pushed commits
and runs `pnpm test:editor:ui:cov` when they touch `apps/editor/ui-react/`,
`pnpm-lock.yaml`, or the root `package.json`. Rust coverage runs first, so
its failure stops the push before the UI suite starts. The hook tries
`pnpm test:editor:ui:cov:status` first and skips the full run when the stamp
matches. The stamp hashes the working tree, so the hook trusts it only when
every pushed commit is HEAD and the UI working tree is clean; it also skips
tag pushes and branch deletes. `SKIP_COV=1 git push` prints a skip for both
gates. `pnpm test:editor:ui:cov` runs `vitest run --coverage` for
`apps/editor/ui-react`, writes a JSON summary under `target/ui-coverage/`,
and checks the floors and baseline in `scripts/check-ui-cov.js` and
`scripts/ui-coverage-baseline.json`. Never lower a floor or widen an
exemption to make a run pass; add tests or report the gap.
`pnpm test:editor:ui:cov:status` checks the stamp and
`pnpm clean:editor:ui:cov` removes the report and stamp.
