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

Run `pnpm install` once per worktree before committing anything outside Rust
and TOML. The hook prints failures with fixes; fix them instead of using
`git commit --no-verify`.

## Checks and conventions

- `pnpm check` runs format, lint, and test; see `package.json` for scoped
  scripts.
- UI lint includes Knip and dependency-cruiser. Add ignores and architecture
  exceptions only with a written reason next to them.
- Markdown wraps at 80 columns and prefers lists to wide tables.
  `pnpm fix:docs` rewrites files and needs re-staging.
- Rust lint/test use a shared cross-worktree cache. See
  `scripts/cargo-cache.js` before deleting or changing it.

## Coverage

Coverage runs at push, not `pnpm check`; triggers and mechanics live in
`.githooks/pre-push` and `scripts/check-{cov,ui-cov}.js`. Run
`pnpm test:editor:{rust,ui}:cov` for earlier feedback, or `...:cov:status`
before pushing. Never lower a floor or widen an exemption—add tests or report
the gap. `SKIP_COV=1` skips both gates.
