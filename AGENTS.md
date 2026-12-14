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
failure. Run `pnpm install` once per worktree before committing UI or Markdown
changes. Fix failures instead of using `git commit --no-verify`.

## Checks

`pnpm check` is the full lint and test run. `pnpm lint`, `pnpm test`,
`pnpm lint:docs`, `pnpm lint:deps`, and `pnpm test:cov` stay outside it; see the
`package.json` scripts and `scripts/check-cov.mjs` for what each does.

Markdown uses 80-column wrapping and lists where a wide table would not fit.
`pnpm fix:docs` rewrites files and needs re-staging. None of the format scripts
are part of `check`.

## Rust coverage

Coverage runs at push, not at hand-off: `.githooks/pre-push` runs
`pnpm test:cov` when the pushed commits touch Rust, so agents do not need a
manual run before handing work back. Run it yourself to get the answer early,
or when hooks are off (`git push --no-verify`). The module and per-file floors
and the baseline ratchet live in `scripts/check-cov.mjs`; never lower a floor
or widen an exemption to make a run pass — add the tests or report the gap.
`pnpm test:cov:status` checks whether the last green run still matches the
tree; `pnpm clean:cov` reclaims the space.
