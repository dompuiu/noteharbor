## Agent skills

### Issue tracker

Issues live on the local `tsk` board in the `noteharbor` project; specs stay markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage roles map to tsk statuses (`open`, `blocked`, `ready`, `done`+archived) and category threads (`bug`, `enhancement`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Rust coverage

Run `pnpm check:cov` by hand before handing off Rust changes; it is not part of the pre-commit hook. It needs `cargo-llvm-cov` and rustup's `llvm-tools-preview`, and enforces 80% overall line coverage, 85% for `archive`, 75% for `scrape`, and 90% for `images`.
