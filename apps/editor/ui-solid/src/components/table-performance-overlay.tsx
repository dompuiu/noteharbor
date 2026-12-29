/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Performance readout keeps the burst accumulator, measurement bridge, and overlay panel together. */
import { onFlush, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import performanceRowsModule from "../lib/performance-rows";

interface CommitBurst {
  duration: number;
  lastCommitAt: number;
  readonly rowIds: Set<number>;
}

interface PerformanceContext {
  readonly burstReference: LockedReferenceObject<CommitBurst | undefined>;
  readonly durationReference: LockedReferenceObject<
    LockedHTMLSpanElement | undefined
  >;
  readonly latestReference: LockedReferenceObject<{
    duration: string;
    rows: string;
  }>;
  readonly rows: Set<number>;
  readonly rowsReference: LockedReferenceObject<
    LockedHTMLSpanElement | undefined
  >;
}

interface PerformanceOverlayProperties {
  readonly children?: ReadonlyContent;
}

interface PerformanceModel {
  readonly context: PerformanceContext;
}

interface PerformancePanelProperties {
  readonly context: Readonly<PerformanceContext>;
}

interface TableCommitMeasure {
  readonly actualDuration: number;
  readonly baseDuration: number;
  readonly id: string;
  readonly phase: "mount" | "update";
  readonly rows: number;
  readonly startTime: number;
}

type PerformanceGlobal = typeof globalThis & {
  __noteHarborPerformanceRows?: Set<number>;
};

const { PERF_ROWS_KEY, setPerformanceCommitListener } = performanceRowsModule,
  BURST_GAP_MS = 200,
  TABLE_COMMIT_MEASURE = "noteharbor:table-commit",
  PERF_PANEL_STYLE: JSX.CSSProperties = {
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    "border-radius": "6px",
    bottom: "12px",
    color: "#e2e8f0",
    display: "flex",
    "font-family": "ui-monospace, SFMono-Regular, Menlo, monospace",
    "font-size": "12px",
    gap: "10px",
    "line-height": "1.4",
    padding: "6px 10px",
    "pointer-events": "none",
    position: "fixed",
    right: "12px",
    "z-index": "1000",
  },
  LABEL_STYLE: JSX.CSSProperties = { color: "#94a3b8" },
  VALUE_STYLE: JSX.CSSProperties = { "font-variant-numeric": "tabular-nums" },
  performanceGlobal = function performanceGlobal(): PerformanceGlobal {
    return globalThis;
  },
  registerRowSet = function registerRowSet(rows: Set<number>): Set<number> {
    const globals = performanceGlobal();
    if (globals.__noteHarborPerformanceRows !== rows) {
      globals.__noteHarborPerformanceRows = rows;
    }
    return rows;
  },
  initialRowSet = function initialRowSet(): Set<number> {
    const existing = performanceGlobal().__noteHarborPerformanceRows;
    if (existing) {
      return existing;
    }
    return registerRowSet(new Set<number>());
  },
  removePerformanceRowSet = function removePerformanceRowSet(
    rows: Set<number>,
  ): void {
    if (performanceGlobal().__noteHarborPerformanceRows === rows) {
      Reflect.deleteProperty(performanceGlobal(), PERF_ROWS_KEY);
    }
  },
  paintValue = function paintValue(
    reference: PerformanceContext["durationReference"],
    value: string,
  ): void {
    if (reference.current) {
      Reflect.set(reference.current, "textContent", value);
    }
  },
  paintPerformanceValues = function paintPerformanceValues(
    context: Readonly<PerformanceContext>,
  ): void {
    paintValue(
      context.durationReference,
      context.latestReference.current.duration,
    );
    paintValue(context.rowsReference, context.latestReference.current.rows);
  },
  createCommitBurst = function createCommitBurst(
    burstReference: PerformanceContext["burstReference"],
    now: number,
  ): CommitBurst {
    const nextBurst: CommitBurst = {
      duration: 0,
      lastCommitAt: now,
      rowIds: new Set<number>(),
    };
    burstReference.current = nextBurst;
    return nextBurst;
  },
  ensureCommitBurst = function ensureCommitBurst(
    burstReference: PerformanceContext["burstReference"],
    now: number,
  ): CommitBurst {
    const { current } = burstReference;
    if (current && now - current.lastCommitAt <= BURST_GAP_MS) {
      return current;
    }
    return createCommitBurst(burstReference, now);
  },
  measureTableCommit = function measureTableCommit(
    measure: TableCommitMeasure,
  ): void {
    // Playwright can collect every commit instead of sampling the panel.
    try {
      performance.measure(TABLE_COMMIT_MEASURE, {
        detail: {
          actualDuration: measure.actualDuration,
          baseDuration: measure.baseDuration,
          id: measure.id,
          phase: measure.phase,
          rows: measure.rows,
        },
        end: measure.startTime + measure.actualDuration,
        start: measure.startTime,
      });
    } catch {
      // User Timing options are missing in older engines; the panel still
      // Reports the same numbers.
    }
  },
  recordCommit = function recordCommit(
    context: Readonly<PerformanceContext>,
    id: string,
    startTime: number,
  ): void {
    const now = performance.now(),
      duration = Math.max(0, now - startTime),
      renderedRowIds = [...context.rows],
      burst = ensureCommitBurst(context.burstReference, now);
    context.rows.clear();
    burst.duration += duration;
    burst.lastCommitAt = now;
    for (const rowId of renderedRowIds) {
      burst.rowIds.add(rowId);
    }
    context.latestReference.current = {
      duration: `${burst.duration.toFixed(1)} ms`,
      rows: `${burst.rowIds.size} rows`,
    };
    paintPerformanceValues(context);
    measureTableCommit({
      actualDuration: duration,
      baseDuration: duration,
      id,
      phase: "update",
      rows: renderedRowIds.length,
      startTime,
    });
  },
  usePerformanceModel = function usePerformanceModel(
    id: string,
  ): PerformanceModel {
    const rows = initialRowSet(),
      durationReference: LockedReferenceObject<
        LockedHTMLSpanElement | undefined
      > = {
        current: undefined,
      },
      rowsReference: LockedReferenceObject<LockedHTMLSpanElement | undefined> =
        {
          current: undefined,
        },
      latestReference = {
        current: { duration: "-", rows: "- rows" },
      },
      burstReference: LockedReferenceObject<CommitBurst | undefined> = {
        current: undefined,
      },
      pendingStart: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      context: PerformanceContext = {
        burstReference,
        durationReference,
        latestReference,
        rows,
        rowsReference,
      };
    let isActive = true;
    const listener = function listener(): void {
      if (!isActive || pendingStart.current !== undefined) {
        return;
      }
      pendingStart.current = performance.now();
      onFlush((): void => {
        const startTime = pendingStart.current;
        pendingStart.current = undefined;
        if (!isActive || startTime === undefined) {
          return;
        }
        recordCommit(context, id, startTime);
      });
    };
    registerRowSet(rows);
    setPerformanceCommitListener(listener);
    paintPerformanceValues(context);
    onSettled((): (() => void) => (): void => {
      isActive = false;
      setPerformanceCommitListener(undefined);
      removePerformanceRowSet(rows);
    });
    return { context };
  },
  PerformanceOverlayPanel = function PerformanceOverlayPanel(
    properties: Readonly<PerformancePanelProperties>,
  ): JSX.Element {
    return (
      <aside
        aria-label="Table performance"
        class="table-perf-overlay"
        role="status"
        style={PERF_PANEL_STYLE}
      >
        <span style={LABEL_STYLE}>commit</span>
        <span
          class="table-perf-overlay-duration"
          ref={(element: LockedHTMLSpanElement | null): void => {
            properties.context.durationReference.current = element ?? undefined;
          }}
          style={VALUE_STYLE}
        >
          -
        </span>
        <span style={LABEL_STYLE}>rendered</span>
        <span
          class="table-perf-overlay-rows"
          ref={(element: LockedHTMLSpanElement | null): void => {
            properties.context.rowsReference.current = element ?? undefined;
          }}
          style={VALUE_STYLE}
        >
          - rows
        </span>
      </aside>
    );
  },
  TablePerformanceOverlay = function TablePerformanceOverlay(
    properties: Readonly<PerformanceOverlayProperties>,
  ): JSX.Element {
    const model = usePerformanceModel("notes-table");
    return (
      <>
        {properties.children}
        <PerformanceOverlayPanel context={model.context} />
      </>
    );
  },
  ShowcasePerformanceOverlay = function ShowcasePerformanceOverlay(
    properties: Readonly<PerformanceOverlayProperties>,
  ): JSX.Element {
    usePerformanceModel("showcase");
    return <>{properties.children}</>;
  },
  tablePerformanceOverlayModule = {
    PERF_ROWS_KEY,
    ShowcasePerformanceOverlay,
    TablePerformanceOverlay,
  };

export default tablePerformanceOverlayModule;
