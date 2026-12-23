import {
  type CSSProperties,
  type JSX,
  Profiler,
  useEffect,
  useMemo,
  useRef,
} from "react";

// The note rows add their id here while they render (see NoteRow.jsx), and the
// Profiler callback drains the set after each commit. A dev-only global means
// The row does not import the overlay (or React's Profiler) unless the readout
// Is switched on.
const burstGapMs = 200,
  updateCommitBurst = function updateCommitBurst({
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
      Reflect.set(burstRef, "current", burst);
    }

    Reflect.set(burst, "duration", burst.duration + actualDuration);
    Reflect.set(burst, "lastCommitAt", now);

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
  registerRowSet = function registerRowSet(
    rows: Readonly<Set<number>>,
  ): Set<number> {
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
  }: TablePerformanceOverlayProperties): JSX.Element {
    const rows = useMemo(() => initialRowSet(), []),
      durationReference = useRef<HTMLSpanElement | null>(null),
      rowsReference = useRef<HTMLSpanElement | null>(null),
      // The profiler callback can run before the panel's refs are attached on the
      // First commit, so keep the latest numbers here and paint them after mount.
      latestReference = useRef({ duration: "-", rows: "- rows" }),
      burstReference = useRef<CommitBurst | undefined>(undefined);
    {
      const paint = function paint(): void {
          if (durationReference.current) {
            durationReference.current.textContent =
              latestReference.current.duration;
          }

          if (rowsReference.current) {
            rowsReference.current.textContent = latestReference.current.rows;
          }
        },
        handleProfilerRender = function handleProfilerRender(
          ...arguments_: readonly [
            id: string,
            phase: "mount" | "update" | "nested-update",
            actualDuration: number,
            baseDuration: number,
            startTime: number,
          ]
        ): void {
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

        return (): void => {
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
  readonly actualDuration: number;
  readonly burstRef: LockedReferenceObject<CommitBurst | undefined>;
  readonly renderedRowIds: readonly number[];
}

interface TableCommitMeasure {
  readonly actualDuration: number;
  readonly baseDuration: number;
  readonly id: string;
  readonly phase: "mount" | "update" | "nested-update";
  readonly rows: number;
  readonly startTime: number;
}

// The dev readout's row set is optional: it exists only while the overlay is
// Mounted, so the global carries it as an optional property.
type PerformanceGlobal = typeof globalThis & {
  readonly __noteHarborPerformanceRows?: Readonly<Set<number>>;
};

// Wrap the Table screen when the URL carries the `perf` flag. React's commit
// Time is the number that matters for this work, and the row count tells you
// How much of the table the commit actually touched.
interface TablePerformanceOverlayProperties {
  readonly children: LockedReactNode;
}

interface CommitBurst {
  readonly duration: number;
  readonly rowIds: Readonly<Set<number>>;
  readonly lastCommitAt: number;
}

export default tablePerformanceOverlayModule;
