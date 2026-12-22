import {
  type CSSProperties,
  Profiler,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from "react";

// The note rows add their id here while they render (see NoteRow.jsx), and the
// Profiler callback drains the set after each commit. A dev-only global means
// The row does not import the overlay (or React's Profiler) unless the readout
// Is switched on.
const updateCommitBurst = function updateCommitBurst({
    actualDuration,
    burstRef,
    renderedRowIds,
  }: CommitBurstUpdate): CommitBurst {
    const now = performance.now();
    let burst = burstRef.current;

    if (!burst || now - burst.lastCommitAt > burstGapMs) {
      burst = {
        duration: 0,
        lastCommitAt: now,
        rowIds: new Set<number>(),
      };
      burstRef.current = burst;
    }

    burst.duration += actualDuration;
    burst.lastCommitAt = now;

    for (const rowId of renderedRowIds) {
      burst.rowIds.add(rowId);
    }

    return burst;
  },
  measureTableCommit = function measureTableCommit({
    actualDuration,
    baseDuration,
    id,
    phase,
    rows,
    startTime,
  }: TableCommitMeasure): void {
    // Playwright can collect every commit instead of sampling the panel.
    try {
      performance.measure("noteharbor:table-commit", {
        detail: {
          actualDuration,
          baseDuration,
          id,
          phase,
          rows,
        },
        end: startTime + actualDuration,
        start: startTime,
      });
    } catch {
      // User Timing options are missing in older engines; the panel still
      // Reports the same numbers.
    }
  },
  PERF_ROWS_KEY = "__noteHarborPerformanceRows",
  // Commits from one interaction can land in a burst: a data update, then a
  // Nested layout update or a passive reset with no row renders. Keep the burst
  // Together so a trailing empty commit cannot overwrite the rows the burst did
  // Render. A pause longer than this starts a new burst.
  burstGapMs = 200,
  panelStyle: CSSProperties = {
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    borderRadius: 6,
    bottom: 12,
    color: "#e2e8f0",
    display: "flex",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 12,
    gap: 10,
    lineHeight: 1.4,
    padding: "6px 10px",
    pointerEvents: "none",
    position: "fixed",
    right: 12,
    zIndex: 1000,
  },
  labelStyle: CSSProperties = { color: "#94a3b8" },
  valueStyle: CSSProperties = { fontVariantNumeric: "tabular-nums" },
  performanceGlobal = function performanceGlobal(): PerformanceGlobal {
    return globalThis;
  },
  // Called from a lazy state initializer, before any row renders, and again from
  // The mount effect. The effect re-registers after StrictMode's simulated
  // Unmount deletes the global; keeping the creation in a hook plus effect (not
  // A bare render-time call) stops the compiler from caching the lookup across
  // That cleanup.
  registerRowSet = function registerRowSet(rows: Set<number>): Set<number> {
    const globals = performanceGlobal();

    if (globals.__noteHarborPerformanceRows !== rows) {
      globals.__noteHarborPerformanceRows = rows;
    }

    return rows;
  },
  initialRowSet = function initialRowSet(): Set<number> {
    const globals = performanceGlobal();

    if (globals.__noteHarborPerformanceRows) {
      return globals.__noteHarborPerformanceRows;
    }

    return registerRowSet(new Set<number>());
  },
  TablePerformanceOverlay = function TablePerformanceOverlay({
    children,
  }: TablePerformanceOverlayProperties) {
    const rows = useMemo(() => initialRowSet(), []),
      durationReference = useRef<HTMLSpanElement | null>(null),
      rowsReference = useRef<HTMLSpanElement | null>(null),
      // The profiler callback can run before the panel's refs are attached on the
      // First commit, so keep the latest numbers here and paint them after mount.
      latestReference = useRef({ duration: "-", rows: "- rows" }),
      burstReference = useRef<CommitBurst | undefined>(undefined);
    {
      const paint = function paint() {
          if (durationReference.current) {
            durationReference.current.textContent =
              latestReference.current.duration;
          }

          if (rowsReference.current) {
            rowsReference.current.textContent = latestReference.current.rows;
          }
        },
        handleProfilerRender = function handleProfilerRender(
          ...arguments_: [
            id: string,
            phase: "mount" | "update" | "nested-update",
            actualDuration: number,
            baseDuration: number,
            startTime: number,
          ]
        ) {
          const [id, phase, actualDuration, baseDuration, startTime] =
              arguments_,
            renderedRowIds = [...rows],
            renderedRows = renderedRowIds.length;
          rows.clear();

          {
            const burst = updateCommitBurst({
              actualDuration,
              burstRef: burstReference,
              renderedRowIds,
            });

            latestReference.current = {
              duration: `${burst.duration.toFixed(1)} ms`,
              rows: `${burst.rowIds.size} rows`,
            };
          }
          paint();

          measureTableCommit({
            actualDuration,
            baseDuration,
            id,
            phase,
            rows: renderedRows,
            startTime,
          });
        };

      useEffect(() => {
        registerRowSet(rows);
        paint();

        return () => {
          if (performanceGlobal().__noteHarborPerformanceRows === rows) {
            delete performanceGlobal().__noteHarborPerformanceRows;
          }
        };
        // The panel is painted once on mount; later commits paint from the
        // Profiler callback itself, before re-rendering anything.
      }, [rows]);

      return (
        <>
          <Profiler id="notes-table" onRender={handleProfilerRender}>
            {children}
          </Profiler>
          <aside
            aria-label="Table performance"
            className="table-perf-overlay"
            role="status"
            style={panelStyle}
          >
            <span style={labelStyle}>commit</span>
            <span
              className="table-perf-overlay-duration"
              ref={durationReference}
              style={valueStyle}
            >
              -
            </span>
            <span style={labelStyle}>rendered</span>
            <span
              className="table-perf-overlay-rows"
              ref={rowsReference}
              style={valueStyle}
            >
              - rows
            </span>
          </aside>
        </>
      );
    }
  },
  tablePerformanceOverlayModule = {
    PERF_ROWS_KEY,
    TablePerformanceOverlay,
  } as const;

interface CommitBurstUpdate {
  actualDuration: number;
  burstRef: RefObject<CommitBurst | undefined>;
  renderedRowIds: number[];
}

interface TableCommitMeasure {
  actualDuration: number;
  baseDuration: number;
  id: string;
  phase: "mount" | "update" | "nested-update";
  rows: number;
  startTime: number;
}

// The dev readout's row set is optional: it exists only while the overlay is
// Mounted, so the global carries it as an optional property.
type PerformanceGlobal = typeof globalThis & {
  __noteHarborPerformanceRows?: Set<number>;
};

// Wrap the Table screen when the URL carries the `perf` flag. React's commit
// Time is the number that matters for this work, and the row count tells you
// How much of the table the commit actually touched.
interface TablePerformanceOverlayProperties {
  children: ReactNode;
}

interface CommitBurst {
  duration: number;
  rowIds: Set<number>;
  lastCommitAt: number;
}

export default tablePerformanceOverlayModule;
