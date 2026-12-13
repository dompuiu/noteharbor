## Agent skills

### Issue tracker

Issues live on the local `tsk` board in the `noteharbor` project; specs stay markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage roles map to tsk statuses (`open`, `blocked`, `ready`, `done`+archived) and category threads (`bug`, `enhancement`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Commit hooks

`pnpm install` runs `scripts/install-hooks.mjs`, which points `core.hooksPath` at
`.githooks/`. `.githooks/pre-commit` runs the `check:rust` package script (via
`npm`, so a fresh worktree with no `node_modules` can still commit) when the
staged paths include Rust sources, Cargo files, or `rustfmt.toml`; other commits
run nothing. Fix failures rather than using `git commit --no-verify`; the
toolchain is not pinned, so a Rust upgrade may redden the gate and is fixed
forward in one commit.
