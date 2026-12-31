# Solid parity report

The Solid 2 editor in `apps/editor/ui-solid` is the default editor UI. The
React editor in `apps/editor/ui-react` stays available as an opt-in app for
parity checks.

## Selecting the app

`NOTE_HARBOR_UI` selects the app for development, builds, Tauri commands, and
the Rust server web dist default. Dev, build, and Tauri commands also accept
`--ui react`:

```bash
NOTE_HARBOR_UI=react pnpm dev
pnpm dev --ui react
```

`NOTE_HARBOR_UI` defaults to `solid`. `NOTE_HARBOR_WEB_DIST_DIR` still overrides
the UI choice. The Tauri React build uses `src-tauri/tauri.react.conf.json`.

## Screen and flow parity

Ports live in `apps/editor/ui-solid` with ported Vitest suites:

- Table screen: filters, find bar, selection, bulk actions, row menus,
  drag reorder, thumbnail hover preview, inline collection edit, create/edit
  overlays, slideshow, and keyboard shortcuts.
- All notes screen: union rows, collection filter, URL state, find, slideshow,
  and read-only behavior.
- Import / Export: archive import, collection and Showcase export selection,
  app data deletion, and desktop save location prompts.
- Note editor and slideshow: create, edit, move, images, tags, ownership, Auto
  Populate, navigation, and overlay close behavior.
- Image popover / zoom view: opening, fit and actual sizing, zoom stepping,
  pan drag, previous/next, and keyboard dismissal.
- Showcases: canvas cards, groupings, categories, placeholders, moves,
  duplicate flows, siblings tray, cover choices, layouts, photo size, and
  slideshow.
- Collections management: create, rename, delete, draft discard, and reorder.
- Routing and redirects: default destination, retired paths, hash editor
  routes, and Showcase drill URLs.
- Desktop runtime, connection states, and accessibility: Tauri bridge
  behavior, offline/connection recovery, dialogs, focus restoration, and ARIA
  roles and labels.

The sidebar keyboard cursor matches React: `b` opens the rail on the current
option, while arrows, `j`/`k`, Home/End, Tab/Shift+Tab, Enter/Space, and Escape
keep their behavior. Escape returns focus to the opener; activating a link
moves focus with the page. Text fields and modal windows keep the letter `b`.
Hover and `:focus-visible` open the rail without JavaScript hover state, so
clicking blank space does not keep it open after the pointer leaves.

## Timing and row reporting

- `src/lib/performance-rows.ts` reports each Solid row derivation that
  invalidates into `globalThis.__noteHarborPerformanceRows`, a dev-only set
  read by the dev overlay. The benchmark runner reads the resulting User
  Timing measures.
- `TablePerformanceBoundary` and `ShowcasePerformanceBoundary` lazily load the
  dev-only overlay only when the URL has `?perf`. Production builds drop the
  branch and the overlay chunk.
- The table overlay accumulates commits in a burst and writes
  `noteharbor:table-commit` User Timing measures for Playwright collection.
- Solid contracts in `tests/notes-table.performance-contracts.test.tsx` observe
  DOM mutations and row derivations for filter drafts, cursor moves, checkbox
  toggles, thumbnail hover preview, and scroll window updates.
  `tests/showcase.performance-contracts.test.tsx` observes card row reports
  when drop and drag props change.

## Checks

- `pnpm check` covers formatting, Solid lint, and Solid tests; React checks
  run explicitly with `pnpm check:editor:ui:react`.
- `pnpm test:editor:ui:cov` enforces Solid coverage floors and baseline;
  React coverage runs explicitly with `pnpm test:editor:ui:react:cov`.
- `pnpm --filter editor_ui_solid build` and
  `pnpm --filter editor_ui_react build` verify both production bundles.
- Rust dist-path tests, script tests, Tauri packaging, CSS lint, and docs lint
  run in the normal gates.

## Residual risks

- React remains the default. Solid has its own checked-in dev baseline in
  `docs/performance-baseline-solid.json` and a comparison gate against React
  with a 5% noise tolerance and a median of three runs. The full comparison at
  5k and 20k in dev and production passes with no solid loss.
- Solid production JS totals 279.6 KiB gzipped (`gzip -9 -n`) summed per
  file, against React at 415.2 KiB. Neither production dist contains the dev
  perf overlay chunk or sourcemaps.
- The two UIs duplicate markup, styles, and some logic by design; cross-app
  jscpd skips marked parity blocks, so future feature changes must be applied
  to both apps.
- The Solid performance overlay observes row derivations through the shared
  dev-only set rather than React render hooks. Measures start at the first row
  report, `phase` is always `"update"`, `baseDuration` mirrors
  `actualDuration`, and zero-row commits are only recorded when a row
  derivation reports. Compare Solid timings as relative trends, not exact
  React Profiler equivalents.
