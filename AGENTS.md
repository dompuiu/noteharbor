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

`pnpm install` runs `scripts/install-hooks.mjs`, which points `core.hooksPath`
at `.githooks/`. `.githooks/pre-commit` selects a gate by staged path and runs
its `package.json` scripts through `npm`:

- Rust sources, Cargo files, or `rustfmt.toml` run `lint:rust` and `test:rust`.
  A fresh worktree with no `node_modules` can still commit Rust changes.
- A staged `Cargo.lock` also runs `lint:deps` (`cargo deny --offline check`
  with `deny.toml`). It needs cargo-deny 0.22 or newer on PATH and an advisory
  database from `cargo deny fetch`.
- `*.ts`, `*.tsx`, `.oxlintrc.json`, the UI `tsconfig.json`, the root
  `package.json`, `apps/editor/ui-react/package.json`, or `pnpm-lock.yaml`
  first run `format:staged`, then `lint:ui` and `test:ui`. The format step
  reads every staged path Prettier supports, not only the UI globs. It rewrites
  those files in the working tree and re-stages them, so the gates that follow
  read the final bytes. It refuses a file that also has unstaged changes.
  `node scripts/format-staged.mjs <file>...` formats explicit paths and leaves
  the index alone. The Markdown gate itself never writes; it checks the index
  contents.
- `*.md` runs `lint:docs` against the index contents. `pnpm lint:docs` lints
  every tracked Markdown file; `pnpm fix:docs` formats it with Prettier and
  applies markdownlint's automatic fixes, which then need re-staging.

The UI and Markdown gates need `pnpm install` once per worktree; the Rust and
dependency gates need only Node and cargo. Other commits run nothing. Fix
failures rather than using `git commit --no-verify`; the Rust toolchain is not
pinned, so an upgrade may redden the gate and is fixed forward in one commit.

`.markdownlint.json` keeps the default rules. The docs use 80-column wrapping
and lists where a wide table would not fit, so `pnpm lint:docs` passes with no
rule overrides. Prettier formats the same files, and its default `proseWrap`
of `preserve` keeps that wrapping.

## Checks

`lint` runs `lint:rust` and `lint:ui`; `test` runs `test:rust`, `test:ui`, and
`test:scripts`; `check` runs both. The docs lint, dependency audit, and
coverage stay separate.

`test:scripts` runs `scripts/format-staged.test.mjs` with `node --test`; each
case builds a throwaway Git repository.

`format` runs Prettier over the tree and rewrites files; `format:check`
reports drift without writing. `format:staged` formats the staged files
Prettier supports and re-stages them; the UI gate runs it, and it rewrites the
working tree. None of the three is part of `check`, and the commit hook runs
only `format:staged`.

`lint:ui` is two named steps: `lint:ui:oxlint` runs `oxlint --type-aware`
over the UI app with the root `.oxlintrc.json`, then `lint:ui:tsc` runs the
React project's `tsc --noEmit`. tsc stays the type authority; oxlint adds the
type-aware lint rules. The config gates on correctness, keeps noisy rules at
warn, and turns off rules whose patterns the app uses deliberately, each with
a comment.

`lint:ui` and `test:ui` call npm in `apps/editor/ui-react` instead of
`pnpm --filter` because the filtered script aborted with
`ERR_PNPM_VERIFY_DEPS_BEFORE_RUN` when that project's dependencies were
unresolved. `pnpm install` once per worktree installs both the root `oxlint`
binary and the app's dependencies.

## Package manager

The `packageManager` pin feeds Corepack. `pmOnFail: ignore` stops pnpm 12 from
adding a boot document with its own resolution to `pnpm-lock.yaml`.

## Rust coverage

Run `pnpm test:cov` before handing off Rust changes; it is not part of the
pre-commit hook. It needs `cargo-llvm-cov` and rustup's `llvm-tools-preview`,
and enforces 95% overall line coverage, 95% for `archive`, 95% for `scrape`,
and 95% for `images`. Every file over 100 lines also needs 90% on its own, so
a large file cannot ride the aggregate.

The floors are the backstop. A green run also records each total in
`scripts/coverage-baseline.json`, and a later run fails when a total sits more
than 0.5 points below its recorded value. Commit the baseline when a run raises
a row. To lower a row on purpose, edit the baseline in the same commit as the
change and say why in the commit message.

A green run writes `target/coverage-stamp.json` with a hash of the Rust
sources and manifests it read. `pnpm test:cov:status` reads it and exits 0
while the tree still matches, so a reviewer checks the handoff without
rerunning the suite.
`pnpm clean:cov` deletes `target/llvm-cov-target` and the stamp; the
instrumented target measured 7.5 GB here.

Two files are exempt and left out of those totals:

- `src/scrape/browser.rs`: attaches to a live Chrome over CDP through
  `chromiumoxide`; there is no unit harness for the browser session.
- `src/main.rs`: binary wiring only; it starts the server and holds no logic.

`scripts/check-cov.mjs` names both files and the reason, so the exemption lives
next to the floors. The raw `cargo llvm-cov` summary still counts those files,
so it reads lower than `pnpm test:cov`; trust the script. Never lower a floor
or widen an exemption to make a run pass; fix the missing tests or report the
gap.
