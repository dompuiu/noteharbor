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
moves, checkbox toggles, and scroll window updates. A separate Solid suite
covers showcase row reports. Solid also has an opt-in dev `?perf` readout. This
benchmark complements those fast guards with real layout, paint, network,
memory and interaction timings; its checked-in baseline remains for the default
React app (see the [Solid parity report](solid-parity.md)).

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
  `table-performance-overlay.tsx`), rendered row count, DOM nodes, JS heap,
  and table-ready time. TTI is the start of the 500 ms quiet window after the
  table renders: the latest of table ready, first contentful paint and the
  last long-task end, after the main thread stays free of long tasks for
  500 ms.
- **Filter keystrokes**: select the Denomination filter and type
  `Denom 0001`; each keystroke records keydown-to-next-paint (double
  `requestAnimationFrame`), React commits, and long tasks.
- **Long-list interactions**: checkbox selection, cursor `ArrowDown`, hover
  thumbnail preview, drag reorder through the HTTP request, table scroll FPS
  over 1800 ms of `requestAnimationFrame` scrolling, and three slideshow
  `ArrowRight` steps. Every step records interaction latency, commit measures
  and image requests.
- **Showcase**: load the virtualized 500-card showcase (ready when the first
  visible window and its images mount), count rendered cards, image requests,
  DOM nodes, heap, long tasks, and scroll FPS over 1500 ms. A six-step
  drag-over pass across the visible cards records React commits, max commit
  time, and the most cards any one drag-over commit rendered, proving the
  non-target cards stay out of the update.
- **Image requests**: count requests to `/api/images/` during the initial
  table load, table scroll, slideshow steps, and showcase load.

Artifacts go to `target/performance/latest.json` for the default React
baseline run, or `target/performance/comparison.json` for comparison runs. The
checked-in baseline is `docs/performance-baseline.json`; every baseline run
prints `value`, baseline and delta for each metric.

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
pnpm benchmark -- --ui solid --mode prod --sizes 5000 --skip-build
```

`--ui` accepts `react`, `solid`, or `both` and defaults to `react`. `--mode`
accepts `dev`, `prod`, or `both` and defaults to `dev`. The default React dev
run keeps using `latest.json`, budgets, and `--update-baseline`;
`--update-baseline` refuses any other UI or mode combination. Every UI, mode,
and size run re-seeds the same deterministic fixture before measuring so
interactions that change rows do not leak between UIs. Production runs build
the UI with Vite, then serve the build through Vite preview; `--skip-build`
skips both the Rust server build and the UI production build.

Comparison runs write `target/performance/comparison.json`. It holds the
measured metrics and phase status per UI, mode, and size plus per-mode and
per-size metric deltas. The runner exits non-zero when a run errors, a
measurement phase fails or is missing, or the two UIs disagree on which metrics
a phase produced. The Solid table thumbnail hover preview is not ported yet, so
a Solid run currently records a failed `hover` phase and `--ui both` exits
non-zero until that preview lands. Production builds drop the dev-only `?perf`
overlay, so `initialReactCommit*` and other commit measures stay at zero in
production.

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
20k fixture. Limits give a margin over the baseline for machine noise while
still failing structural regressions.

- Load: initial rendered rows stay between 10 and 30 (virtualization),
  initial image requests between 10 and 30, table scroll image requests at
  most 300, initial React commit rows at most 30, commit count at most 30,
  table ready at most 6 s (5k) or 10 s (20k), TTI at most 7 s or 12 s, LCP at
  most 6 s or 10 s.
- Filter and interactions: filter keystroke p95 at most 150 ms and max
  200 ms, filter long tasks at most 2, selection at most 300 ms, cursor at
  most 200 ms, hover preview at most 500 ms, drag reorder at most 3 s (5k)
  or 4 s (20k), slideshow step max at most 250 ms and at most 4 image requests
  per step.
- Scroll and memory: table scroll FPS at least 6 (5k) or 5 (20k), showcase
  scroll FPS at least 12, table heap at most 150 MB (5k) or 200 MB (20k),
  showcase heap at most 160 MB, showcase long task total at most 7 s.
- Showcase: rendered cards stay between 1 and 60, image requests between 1
  and 120, DOM nodes between 500 and 12000, drag-over commits at most 14 with
  max commit time at most 250 ms and at most 6 cards rendered per drag-over
  commit, ready at most 8 s (5k) or 10 s (20k), TTI at most 10 s or 12 s.

## Baseline

Captured on Linux x64, Node v26.13.1, Playwright 1.65.2 with Chromium
159.0.8154.6 at 4x CPU throttle (`docs/performance-baseline.json` contains
every metric per size). Values are machine dependent; compare deltas on the
same machine.

### 5000 notes (4000 in the primary collection)

- Load: table ready 1543.6 ms, TTI 1658.5 ms, LCP 1560 ms, 21 rendered rows,
  21 image requests, 6 long tasks totaling 578 ms, max React commit 163.4 ms,
  12 initial commits totaling 411.9 ms, 18.83 MB JS heap, 1527 DOM nodes.
- Filter and interactions: filter keystroke p95 31.5 ms, max 31.5 ms,
  selection 50.6 ms, cursor 38.5 ms, hover preview 130 ms, drag reorder
  561 ms, slideshow step max 31.2 ms.
- Scroll and images: table scroll 18 FPS with p95 frame 66.7 ms, 132 scroll
  image requests, max 1 image request per slideshow step.
- Showcase: ready 1358.4 ms, TTI 1358.4 ms, LCP 1048 ms, 30 rendered cards,
  30 image requests, 1950 DOM nodes, 15.54 MB heap, scroll 27.4 FPS with p95
  frame 66.7 ms, 12 drag-over commits with 6.1 ms max rendering 2 cards,
  4 long tasks totaling 543 ms.

### 20000 notes (16000 in the primary collection)

- Load: table ready 1974.4 ms, TTI 2311.3 ms, LCP 1992 ms, 21 rendered rows,
  21 image requests, 11 long tasks totaling 965 ms, max React commit 180.6 ms,
  12 initial commits totaling 492.2 ms, 35.85 MB JS heap, 1767 DOM nodes.
- Filter and interactions: filter keystroke p95 33.6 ms, max 33.6 ms,
  selection 57.5 ms, cursor 43.7 ms, hover preview 147 ms, drag reorder
  990 ms, slideshow step max 33 ms.
- Scroll and images: table scroll 16.9 FPS with p95 frame 66.7 ms, 124 scroll
  image requests, max 1 image request per slideshow step.
- Showcase: ready 1596.4 ms, TTI 1596.4 ms, LCP 1200 ms, 30 rendered cards,
  30 image requests, 2226 DOM nodes, 15.79 MB heap, scroll 26.4 FPS with p95
  frame 66.7 ms, 10 drag-over commits with 9.5 ms max rendering 2 cards,
  4 long tasks totaling 629 ms.
