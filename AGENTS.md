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
- `*.ts`, `*.tsx`, the root `package.json`,
  `apps/editor/ui-react/package.json`, or `pnpm-lock.yaml` run `lint:ui` and
  `test:ui`.
- `*.md` runs `lint:docs` against the index contents. `pnpm lint:docs` lints
  every tracked Markdown file and `pnpm fix:docs` applies the automatic fixes,
  which then need re-staging.

The UI and Markdown gates need `pnpm install` once per worktree; the Rust and
dependency gates need only Node and cargo. Other commits run nothing. Fix
failures rather than using `git commit --no-verify`; the Rust toolchain is not
pinned, so an upgrade may redden the gate and is fixed forward in one commit.

`.markdownlint.json` keeps the default rules. The docs use 80-column wrapping
and lists where a wide table would not fit, so `pnpm lint:docs` passes with no
rule overrides.

## Checks

`lint` runs `lint:rust` and `lint:ui`; `test` runs `test:rust` and `test:ui`;
`check` runs both. The docs lint, dependency audit, and coverage stay separate.

`lint:ui` and `test:ui` call npm in `apps/editor/ui-react` instead of
`pnpm --filter` because the filtered script aborted with
`ERR_PNPM_VERIFY_DEPS_BEFORE_RUN` when that project's dependencies were
unresolved. The app still needs `pnpm install` once per worktree.

## Package manager

The `packageManager` pin feeds Corepack. `pmOnFail: ignore` stops pnpm 12 from
adding a boot document with its own resolution to `pnpm-lock.yaml`.

## Rust coverage

Run `pnpm test:cov` by hand before handing off Rust changes; it is not part of
the pre-commit hook. It needs `cargo-llvm-cov` and rustup's
`llvm-tools-preview`, and enforces 80% overall line coverage, 85% for `archive`,
75% for `scrape`, and 90% for `images`.
