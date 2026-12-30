# Performance benchmark

The real-browser benchmark measures the Editor against deterministic synthetic
libraries in Chromium. It lives in `scripts/performance/` and is not imported
by the app, so fixtures and harness code stay out of production bundles.

The jsdom suite in
`apps/editor/ui-react/tests/components/notes-table.budget.test.tsx` mocks the
virtualizer and counts row renders. The Solid preview has a subset of those
contracts in
`apps/editor/ui-solid/tests/notes-table.performance-contracts.test.tsx` that
observe DOM mutations and reactive row derivations for filter drafts, cursor
moves, checkbox toggles, thumbnail hover preview, and scroll window updates. A
separate Solid suite covers showcase row reports. Solid also has an opt-in dev
`?perf` readout. This benchmark complements those fast guards with real layout,
paint, network, memory and interaction timings. React and Solid each have a
checked-in dev baseline; see the [Solid parity report](solid-parity.md).

## Fixtures

`scripts/performance/plan.js` defines two sizes. Every run seeds a fresh SQLite
database and image directory under `target/performance/fixtures/<size>/`.

- `5000`: 5000 notes across 12 collections. The first collection holds 4000
  notes and the remaining 11 collections share the other 1000.
- `20000`: 20000 notes across 24 collections. The first collection holds
  16000 notes and the remaining 23 collections share the other 4000.
- Both sizes include one showcase with 500 cards, 6 tags per collection, two
  tag links per note, deterministic catalog metadata and ownership, and tiny
  PNG files for the first 500 notes (front thumbnail and front full).
- Fixture ids, denominations and labels are deterministic. The plan is seeded
  in one transaction with `node:sqlite` after the Rust server creates the
  schema, so schema migrations stay authoritative.

## What it measures

The runner starts the Rust API and Vite dev server itself, warms the measured
`?perf` table route so Vite has transformed the overlay module, then drives
Playwright Chromium headless at a 1440x900 viewport with CPU throttling at 4x
through CDP (`Emulation.setCPUThrottlingRate`). The cold table load and the
showcase load each use a fresh browser context. The interaction phase reloads
the table route in the table context, keeps app modules warm, and waits for
the load quiet window before measuring interactions. Each page also disables
React's development-only component timing hooks (`console.timeStamp`) so the
dev build's prop-diff timeline logging does not dominate the measurements; the
`?perf` Profiler still records commits.

- **Page load**: LCP, long tasks, React commit measures from the existing
  `?perf` overlay (`noteharbor:table-commit` written by
  `table-performance-overlay.tsx`), rendered row count, attached DOM element
  count, resource transfer size, and table-ready time. Attached elements count
  `document.querySelectorAll("*")`; the raw CDP node count and non-GC harness
  heap stay in the run record as diagnostics. Retained heap is read after
  `HeapProfiler.collectGarbage` forces a GC. TTI is the start of the 500 ms
  quiet window after the table renders: the latest of table ready, first
  contentful paint and the last long-task end, after the main thread stays
  free of long tasks for 500 ms.
- **Filter keystrokes**: select the Denomination filter and type
  `Denom 0001`; each keystroke records keydown-to-next-paint (double
  `requestAnimationFrame`), React commits, and long tasks.
- **Long-list interactions**: checkbox selection, cursor `ArrowDown`, hover
  thumbnail preview latency and image requests, drag reorder through the HTTP
  request, table scroll FPS over 1800 ms of `requestAnimationFrame` scrolling,
  and three slideshow `ArrowRight` steps. After the scroll probe, the runner
  scrolls the full list range over 60 frames and records attached DOM elements
  and forced-GC retained heap. Every step records interaction latency, commit
  measures and image requests.
- **Showcase**: load the virtualized 500-card showcase (ready when the first
  visible window and its images mount), count rendered cards, image requests,
  attached DOM elements, forced-GC retained heap, resource transfer size, long
  tasks, and scroll FPS over 1500 ms. A six-step drag-over pass across the
  visible cards records React commits, max commit time, and the most cards any
  one drag-over commit rendered, proving the non-target cards stay out of the
  update.
- **Image requests**: count requests to `/api/images/` during the initial
  table load, table scroll, slideshow steps, and showcase load.

Both UIs report commit measures under the existing `initialReactCommit*` and
`*Commit*` metric names because the dev overlay writes the same
`noteharbor:table-commit` measures.

Solid dev builds disable the `@solidjs/vite-plugin` Chrome Performance panel
tracks by default. `apps/editor/ui-solid/vite.config.ts` enables
`performanceTracks` only when `SOLID_PERF_TRACKS` is `1`, so normal
development and benchmark runs skip the injected tracking module and the
attribution hold it enables. Start the server with the flag when reactive
tracing is needed:

```bash
SOLID_PERF_TRACKS=1 pnpm --filter editor_ui_solid dev
```

Vite reads the flag when the dev server starts, so restart it after changing
`SOLID_PERF_TRACKS`. Production builds are unchanged.

Artifacts go to `target/performance/latest.json` for the default React
baseline run, `target/performance/latest-solid.json` for a Solid dev baseline
run, or `target/performance/comparison.json` for comparison runs. The checked-in
baselines are `docs/performance-baseline.json` for React and
`docs/performance-baseline-solid.json` for Solid; every baseline run prints
`value`, baseline and delta for each metric.

## Commands

Install dependencies and the pinned Chromium browser once per machine:

```bash
pnpm install
pnpm exec playwright install chromium
```

Run both fixture sizes, build the Rust server, enforce budgets, and print
deltas against the checked-in baseline:

```bash
pnpm benchmark
```

Run one size, skip the Rust build, or point at another baseline:

```bash
pnpm benchmark -- --sizes 5000
pnpm benchmark -- --sizes 20000 --skip-build
pnpm benchmark -- --baseline path/to/baseline.json
```

Refresh the checked-in baseline after an intentional change:

```bash
pnpm benchmark -- --update-baseline
```

Run React, Solid, or both in dev and production and print side-by-side metrics
with Solid-minus-React deltas:

```bash
pnpm benchmark -- --ui both --mode both
pnpm benchmark -- --ui solid --mode dev --sizes 5000 --skip-build
pnpm benchmark -- --ui solid --mode prod --sizes 5000 --skip-build
```

`--ui` accepts `react`, `solid`, or `both` and defaults to `react`. `--mode`
accepts `dev`, `prod`, or `both` and defaults to `dev`. A React or Solid dev
run is a baseline run with its own budgets, baseline file, and artifact path.
`--update-baseline` accepts either dev baseline run and refuses `--ui both` or
any production mode. Every UI, mode, and size run re-seeds the same
deterministic fixture before measuring so interactions that change rows do not
leak between UIs. Production runs build the UI with Vite, then serve the build
through Vite preview; `--skip-build` skips both the Rust server build and the
UI production build.

Comparison runs write `target/performance/comparison.json`. Each UI, mode, and
size case runs three times, alternating React and Solid, and records the median
of each metric. The artifact holds median metrics and phase status per UI, mode,
and size plus per-mode and per-size comparisons. Each comparison row prints the
React value, Solid value, delta, and an explicit `solid win`, `solid loss`, or
`tie` outcome. Outcomes use a 5% noise tolerance; lower is better except
`scrollFps` and `showcaseScrollFps`, where higher is better. A `solid loss`
fails the comparison.

Raw CDP node counts and non-GC harness heap stay in the run records as
diagnostics and are not compared or gated. The runner exits non-zero when a run
errors, a measurement phase fails or is missing, a metric is missing from
either UI, or Solid loses a compared metric beyond tolerance. The recorded
Solid baseline predates the table thumbnail hover preview port, so it has no
`hoverPreview*` fields; fresh and comparison runs record them. While scrolling,
Solid pauses new thumbnail requests and shows a placeholder until idle, then
preloads a four-row lookahead window past the virtual rows; those requests
count toward `scrollImageRequests`. With Solid performance tracks disabled,
Solid wins every table scroll metric (FPS, p95 frame time, dropped-frame ratio,
image requests) against React in dev and production on both sizes. Comparison
runs still show Solid losing on max
initial long task, long-scroll retained heap, showcase scroll and drag-over
metrics, slideshow step image requests and latency, and some interaction
timings, so `--ui both` still exits non-zero until those regressions are
fixed. Production builds drop the
dev-only `?perf` overlay, so `initialReactCommit*` and other commit measures
stay at zero in production.

The command exits `0` when every budget passes or every comparison run
completes, `1` when a budget or comparison failure occurs or a phase errors,
and `2` for bad arguments. `--update-baseline` merges measured sizes into the
existing baseline and updates it only after budgets pass. The unit suite for
the pure harness pieces runs with the other script tests:

```bash
pnpm test:scripts
```

CI needs `cargo`, `pnpm install`, and `pnpm exec playwright install chromium`.
`--skip-build` expects `target/debug/editor_server_rust` from
`cargo build -p editor_server_rust`. `NOTE_HARBOR_BENCH_THROTTLE` overrides
the 4x throttle for local experiments; budgets are calibrated for 4x.

## Budgets

`scripts/performance/budgets.js` holds shared limits plus larger limits for the
20k fixture for the React baseline and a calibrated Solid budget map. Limits
give a margin over the baseline for machine noise while still failing
structural regressions. The same module sets the comparison tolerance, run
count, diagnostic metric names, and metric directions.

The React limits are:

- Load: initial rendered rows stay between 10 and 30 (virtualization),
  initial image requests between 10 and 30, table scroll image requests at
  most 300, initial React commit rows at most 30, commit count at most 30,
  initial attached DOM elements at most 5000, initial forced-GC retained heap
  at most 150 MB (5k) or 200 MB (20k), initial resource transfer size at most
  20 MB, table ready at most 6 s (5k) or 10 s (20k), TTI at most 7 s or 12 s,
  LCP at most 6 s or 10 s.
- Filter and interactions: filter keystroke p95 at most 150 ms and max
  200 ms, filter long tasks at most 2, selection at most 300 ms, cursor at
  most 200 ms, hover preview at most 500 ms with at most 2 image requests,
  drag reorder at most 3 s (5k) or 4 s (20k), slideshow step max at most
  250 ms and at most 4 image requests per step.
- Scroll and memory: table scroll FPS at least 6 (5k) or 5 (20k), showcase
  scroll FPS at least 12, long-scroll attached DOM elements at most 5000,
  long-scroll retained heap at most 250 MB (5k) or 350 MB (20k), showcase
  retained heap at most 160 MB, showcase resource transfer size at most
  20 MB, showcase long task total at most 7 s.
- Showcase: rendered cards stay between 1 and 60, image requests between 1
  and 120, attached DOM elements between 500 and 12000, drag-over commits at
  most 14 with max commit time at most 250 ms and at most 6 cards rendered per
  drag-over commit, ready at most 8 s (5k) or 10 s (20k), TTI at most 10 s or
  12 s.
- Diagnostics: raw CDP node counts and non-GC harness heap have no budgets and
  are excluded from Solid versus React comparisons.

`SOLID_BUDGETS` shares the React shape with overrides for the recorded Solid
baseline, including drag-over rendered cards at most 60, scroll FPS at least 3
(5k) or 2 (20k), showcase scroll FPS at least 6 (5k) or 5 (20k), showcase
scroll frame p95 at most 500 ms (5k) or 600 ms (20k), long-scroll retained heap
at most 200 MB (5k) or 500 MB (20k), and slideshow step p95 at most 300 ms.
The full map lives in `scripts/performance/budgets.js`.

## Baseline

Captured on Linux x64, Node v26.13.1, Playwright 1.65.2 with Chromium
159.0.8154.6 at 4x CPU throttle. `docs/performance-baseline.json` holds the
React baseline captured before the fair-memory metrics were added;
`docs/performance-baseline-solid.json` holds Solid dev medians from three runs
with `SOLID_PERF_TRACKS` unset, refreshed after disabling the plugin
performance tracks. Values are machine dependent; compare deltas on the same
machine.

### React 5000 notes (4000 in the primary collection)

- Load: table ready 1543.6 ms, TTI 1658.5 ms, LCP 1560 ms, 21 rendered rows,
  21 image requests, 6 long tasks totaling 578 ms, max React commit 163.4 ms,
  12 initial commits totaling 411.9 ms, 18.83 MB non-GC harness heap, 1527 CDP
  nodes.
- Filter and interactions: filter keystroke p95 31.5 ms, max 31.5 ms,
  selection 50.6 ms, cursor 38.5 ms, hover preview 130 ms, drag reorder
  561 ms, slideshow step max 31.2 ms.
- Scroll and images: table scroll 18 FPS with p95 frame 66.7 ms, 132 scroll
  image requests, max 1 image request per slideshow step.
- Showcase: ready 1358.4 ms, TTI 1358.4 ms, LCP 1048 ms, 30 rendered cards,
  30 image requests, 1950 CDP nodes, 15.54 MB non-GC harness heap, scroll
  27.4 FPS with p95 frame 66.7 ms, 12 drag-over commits with 6.1 ms max
  rendering 2 cards, 4 long tasks totaling 543 ms.

### React 20000 notes (16000 in the primary collection)

- Load: table ready 1974.4 ms, TTI 2311.3 ms, LCP 1992 ms, 21 rendered rows,
  21 image requests, 11 long tasks totaling 965 ms, max React commit 180.6 ms,
  12 initial commits totaling 492.2 ms, 35.85 MB non-GC harness heap, 1767 CDP
  nodes.
- Filter and interactions: filter keystroke p95 33.6 ms, max 33.6 ms,
  selection 57.5 ms, cursor 43.7 ms, hover preview 147 ms, drag reorder
  990 ms, slideshow step max 33 ms.
- Scroll and images: table scroll 16.9 FPS with p95 frame 66.7 ms, 124 scroll
  image requests, max 1 image request per slideshow step.
- Showcase: ready 1596.4 ms, TTI 1596.4 ms, LCP 1200 ms, 30 rendered cards,
  30 image requests, 2226 CDP nodes, 15.79 MB non-GC harness heap, scroll
  26.4 FPS with p95 frame 66.7 ms, 10 drag-over commits with 9.5 ms max
  rendering 2 cards, 4 long tasks totaling 629 ms.

### Solid dev 5000 notes (4000 in the primary collection)

- Load: table ready 954.7 ms, TTI 1235.2 ms, LCP 976 ms, 21 rendered rows, 21
  image requests, 3 long tasks totaling 467 ms, max commit 80.8 ms, 1 initial
  commit totaling 80.8 ms, 12.42 MB forced-GC retained heap, 12.59 MB non-GC
  harness heap, 1134 attached DOM elements, 2230 CDP nodes, 9190.21 KB
  resource transfer.
- Filter and interactions: filter keystroke p95 30.3 ms, max 30.3 ms,
  selection 41.5 ms, cursor 28.8 ms, hover preview not in the recorded
  baseline, drag reorder 469 ms, slideshow step max 30.9 ms and max 2 image
  requests per step.
- Scroll and memory: table scroll 18 FPS with p95 frame 66.7 ms, 136 scroll
  image requests, 113.58 MB long-scroll forced-GC retained heap with 1047
  attached DOM elements.
- Showcase: ready 1065.8 ms, TTI 1065.8 ms, LCP 776 ms, 42 rendered cards, 42
  image requests, 1770 attached DOM elements, 12 MB forced-GC retained heap,
  8496.98 KB resource transfer, scroll 26.4 FPS with p95 frame 83.3 ms, 6
  drag-over commits with 2.1 ms max rendering 42 cards, 3 long tasks totaling
  401 ms.

### Solid dev 20000 notes (16000 in the primary collection)

- Load: table ready 1316.1 ms, TTI 1556.9 ms, LCP 1336 ms, 21 rendered rows,
  21 image requests, 4 long tasks totaling 599 ms, max commit 89.1 ms, 1
  initial commit totaling 89.1 ms, 19.01 MB forced-GC retained heap, 21.33 MB
  non-GC harness heap, 1314 attached DOM elements, 3795 CDP nodes, 9191.86 KB
  resource transfer.
- Filter and interactions: filter keystroke p95 31 ms, max 31 ms, selection
  57.1 ms, cursor 22.7 ms, hover preview not in the recorded baseline, drag
  reorder 999 ms, slideshow step max 31.5 ms and max 2 image requests per
  step.
- Scroll and memory: table scroll 18.6 FPS with p95 frame 66.7 ms, 140 scroll
  image requests, 123.52 MB long-scroll forced-GC retained heap with 1227
  attached DOM elements.
- Showcase: ready 992.8 ms, TTI 992.8 ms, LCP 752 ms, 42 rendered cards, 42
  image requests, 1950 attached DOM elements, 12.61 MB forced-GC retained
  heap, 8482.1 KB resource transfer, scroll 28.9 FPS with p95 frame 66.7 ms,
  6 drag-over commits with 1.9 ms max rendering 42 cards, 3 long tasks
  totaling 385 ms.
