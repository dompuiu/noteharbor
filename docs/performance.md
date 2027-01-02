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
  and twenty slideshow `ArrowRight` steps. A slideshow step measures keydown
  through the animation frame where the displayed slide image source changes
  and then two more animation frames, so a framework that defers the commit
  past the animation frames still counts the time. After the scroll probe, the
  runner scrolls the full list range over 60 frames and records attached DOM
  elements and forced-GC retained heap. Every step records interaction latency,
  commit measures and image requests.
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

Run the focused Solid dev all-notes benchmark at 5000 notes:

```bash
pnpm benchmark:all-notes -- --runs 3 --skip-build
```

The command warms the app, then measures `/catalog/all-notes` load, the row
actions menu, and filter interactions in fresh browser contexts. It writes
each run plus the min, median, and max of every metric to
`target/performance/all-notes-solid.json`. `--runs` defaults to 3.
`--throttle` and `--skip-build` match the main benchmark.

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
size case runs three times and records the median of each metric. The starting
UI alternates by round, so neither UI runs second in every sample. The artifact
holds median metrics and phase status per UI, mode, and size plus per-mode and
per-size comparisons. Each comparison row prints the React value, Solid value,
delta, and an explicit `solid win`, `solid loss`, or `tie` outcome. Outcomes use
a 5% noise tolerance. Lower is better except `scrollFps` and
`showcaseScrollFps`, where higher is better. A `solid loss` fails the
comparison. Each slideshow measurement presses `ArrowRight` 20 times and
waits for the displayed slide to change before the paint frames.

Raw CDP node counts and non-GC harness heap stay in the run records as
diagnostics and are not compared or gated. The runner exits non-zero when a run
errors, a measurement phase fails or is missing, a metric is missing from
either UI, or Solid loses a compared metric beyond tolerance. The full
comparison at 5k and 20k in dev and production passes with no solid loss. The
recorded dev baselines below come from that same comparison run. While
scrolling, Solid pauses new thumbnail requests and shows a placeholder until
idle, then preloads a four-row lookahead window past the virtual rows; those
requests count toward `scrollImageRequests`. With Solid performance tracks
disabled, Solid wins every table scroll metric (FPS, p95 frame time,
dropped-frame ratio, image requests) against React in dev and production on
both sizes. Dropped frame ratio counts missed frame slots. An interval
spanning N slots missed N-1 frames, and the ratio is missed slots over
expected slots. It tracks FPS and p95 frame time. The old definition counted
every interval over 25 ms the same, so a steady cadence just over the
threshold scored worse than bursty stalls at a lower frame rate. Slideshow
step image requests count only requests for the slide the step displays.
Neighbour preloads that fire during the settle warm the next step and do not
count against the current one. Solid's Showcase grid uses a two-row overscan
window, which mounts 30 cards at the 5k and 20k fixtures; React keeps four
rows and mounts 42. Solid syncs the grid geometry and scroller synchronously on
mount, then measures row heights and applies the measured window on the next
timer, keeping each render task off the long-task path. Production builds
drop the dev-only `?perf` overlay, so `initialReactCommit*` and other commit
measures stay at zero in production. Neither production dist ships the
overlay chunk, its `noteharbor:table-commit` measure, the performance rows
global, or any sourcemap. Solid production JS totals 279.6 KiB gzipped
(`gzip -9 -n`) summed per file, against React at 415.2 KiB.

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
159.0.8154.6 at 4x CPU throttle. Both files hold dev medians from three
comparison runs, refreshed together from one full comparison so React and
Solid deltas use one measurement definition. The Solid run had
`SOLID_PERF_TRACKS` unset. Values are machine dependent; compare deltas on
the same machine.

### React 5000 notes (4000 in the primary collection)

- Load: table ready 1561.1 ms, TTI 2373.2 ms, LCP 1580 ms, 21 rendered rows,
  42 image requests, 8 long tasks totaling 670 ms, max React commit 110 ms,
  11 initial commits totaling 308.6 ms, 23.95 MB non-GC harness heap, 1552 CDP
  nodes.
- Filter and interactions: filter keystroke p95 31.8 ms, max 31.8 ms, selection
  46.3 ms, cursor 42.1 ms, hover preview 112 ms, drag reorder 624 ms,
  slideshow step max 178.8 ms.
- Scroll and images: table scroll 18.6 FPS with p95 frame 66.7 ms, 136 scroll
  image requests, max 1 image request per slideshow step.
- Showcase: ready 1535.3 ms, TTI 1535.3 ms, LCP 1000 ms, 42 rendered cards,
  42 image requests, 2374 CDP nodes, 14.67 MB non-GC harness heap, scroll
  15.5 FPS with p95 frame 116.7 ms, 6 drag-over commits with 15.2 ms max
  rendering 2 cards, 4 long tasks totaling 654 ms.

### React 20000 notes (16000 in the primary collection)

- Load: table ready 2845.8 ms, TTI 2977.5 ms, LCP 2864 ms, 21 rendered rows,
  21 image requests, 15 long tasks totaling 1249 ms, max React commit 188.7 ms,
  11 initial commits totaling 481.3 ms, 30.79 MB non-GC harness heap, 1755 CDP
  nodes.
- Filter and interactions: filter keystroke p95 31 ms, max 31 ms, selection
  52.9 ms, cursor 42.6 ms, hover preview 113 ms, drag reorder 1015 ms,
  slideshow step max 304.1 ms.
- Scroll and images: table scroll 18 FPS with p95 frame 66.7 ms, 132 scroll
  image requests, max 1 image request per slideshow step.
- Showcase: ready 1570.2 ms, TTI 1570.2 ms, LCP 1016 ms, 42 rendered cards,
  42 image requests, 2650 CDP nodes, 15.65 MB non-GC harness heap, scroll
  14.1 FPS with p95 frame 133.3 ms, 6 drag-over commits with 15.3 ms max
  rendering 2 cards, 4 long tasks totaling 685 ms.

### Solid dev 5000 notes (4000 in the primary collection)

- Load: table ready 841.7 ms, TTI 1039 ms, LCP 748 ms, 21 rendered rows, 21
  image requests, 3 long tasks totaling 207 ms, max commit 47.1 ms, 2 initial
  commits totaling 47.5 ms, 11.14 MB forced-GC retained heap, 15.85 MB non-GC
  harness heap, 1134 attached DOM elements, 4226 CDP nodes, 9255.7 KB resource
  transfer.
- Filter and interactions: filter keystroke p95 31.1 ms, max 31.1 ms,
  selection 23.8 ms, cursor 23.2 ms, hover preview 92 ms, drag reorder
  432 ms, slideshow step max 38.7 ms and max 0 displayed-slide image requests
  per step.
- Scroll and memory: table scroll 32 FPS with p95 frame 49.9 ms, 0 scroll
  image requests, 13.18 MB long-scroll forced-GC retained heap with 1047
  attached DOM elements.
- Showcase: ready 861.8 ms, TTI 861.8 ms, LCP 708 ms, 30 rendered cards, 30
  image requests, 1374 attached DOM elements, 10.34 MB forced-GC retained
  heap, 8423.16 KB resource transfer, scroll 39.6 FPS with p95 frame 50.1 ms,
  6 drag-over commits with 0.5 ms max rendering 2 cards, 2 long
  tasks totaling 155 ms.

### Solid dev 20000 notes (16000 in the primary collection)

- Load: table ready 1227.5 ms, TTI 1404.8 ms, LCP 1124 ms, 21 rendered rows, 21
  image requests, 6 long tasks totaling 399 ms, max commit 37.2 ms, 2 initial
  commits totaling 37.3 ms, 16.68 MB forced-GC retained heap, 16.86 MB non-GC
  harness heap, 1314 attached DOM elements, 2536 CDP nodes, 9284.5 KB resource
  transfer.
- Filter and interactions: filter keystroke p95 31.4 ms, max 31.4 ms,
  selection 30.4 ms, cursor 26.5 ms, hover preview 95 ms, drag reorder
  943 ms, slideshow step max 35.9 ms and max 0 displayed-slide image requests
  per step.
- Scroll and memory: table scroll 31 FPS with p95 frame 50 ms, 0 scroll
  image requests, 19.58 MB long-scroll forced-GC retained heap with 1227
  attached DOM elements.
- Showcase: ready 897.2 ms, TTI 897.2 ms, LCP 732 ms, 30 rendered cards, 30
  image requests, 1554 attached DOM elements, 10.89 MB forced-GC retained
  heap, 8602.06 KB resource transfer, scroll 38.4 FPS with p95 frame 50 ms,
  6 drag-over commits with 0.7 ms max rendering 2 cards, 2 long
  tasks totaling 155 ms.
