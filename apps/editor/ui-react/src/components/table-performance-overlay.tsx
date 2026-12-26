import { type JSX, Profiler, useEffect, useMemo, useRef } from "react";
import type TablePerformanceOverlayTypes from "./table-performance-overlay-types";
import tablePerformanceOverlayPanelModule from "./table-performance-overlay-panel";

type CommitBurst = TablePerformanceOverlayTypes["CommitBurst"];
type CommitBurstUpdate = TablePerformanceOverlayTypes["CommitBurstUpdate"];
type CommitUpdateOptions = TablePerformanceOverlayTypes["CommitUpdateOptions"];
type TableCommitMeasure = TablePerformanceOverlayTypes["TableCommitMeasure"];
type ProfilerArguments = TablePerformanceOverlayTypes["ProfilerArguments"];
type ProfilerFields = TablePerformanceOverlayTypes["ProfilerFields"];
type PerformanceContext = TablePerformanceOverlayTypes["PerformanceContext"];
type PerformanceModel = TablePerformanceOverlayTypes["PerformanceModel"];
type TablePerformanceOverlayProperties =
  TablePerformanceOverlayTypes["TablePerformanceOverlayProperties"];
type PerformanceGlobal = TablePerformanceOverlayTypes["PerformanceGlobal"];

// Note rows add their id here; the Profiler callback drains it each commit.
const { PerformanceOverlayPanel } = tablePerformanceOverlayPanelModule,
  burstGapMs = 200,
  createCommitBurst = function createCommitBurst(
    burstReference: CommitBurstUpdate["burstRef"],
    now: number,
  ): CommitBurst {
    const nextBurst = {
      duration: 0,
      lastCommitAt: now,
      rowIds: new Set<number>(),
    };
    Reflect.set(burstReference, "current", nextBurst);
    return nextBurst;
  },
  ensureCommitBurst = function ensureCommitBurst(
    burstReference: CommitBurstUpdate["burstRef"],
    now: number,
  ): CommitBurst {
    const { current } = burstReference;
    if (current && now - current.lastCommitAt <= burstGapMs) {
      return current;
    }
    return createCommitBurst(burstReference, now);
  },
  rememberBurstRowIds = function rememberBurstRowIds(
    burst: CommitBurst,
    renderedRowIds: readonly number[],
  ): void {
    for (const rowId of renderedRowIds) {
      burst.rowIds.add(rowId);
    }
  },
  updateCommitBurst = function updateCommitBurst(
    options: CommitBurstUpdate,
  ): CommitBurst {
    const now = performance.now(),
      burst = ensureCommitBurst(options.burstRef, now);
    Reflect.set(burst, "duration", burst.duration + options.actualDuration);
    Reflect.set(burst, "lastCommitAt", now);
    rememberBurstRowIds(burst, options.renderedRowIds);
    return burst;
  },
  commitMeasureDetail = function commitMeasureDetail(
    measure: TableCommitMeasure,
  ): {
    readonly actualDuration: number;
    readonly baseDuration: number;
    readonly id: string;
    readonly phase: "mount" | "update" | "nested-update";
    readonly rows: number;
  } {
    return {
      actualDuration: measure.actualDuration,
      baseDuration: measure.baseDuration,
      id: measure.id,
      phase: measure.phase,
      rows: measure.rows,
    };
  },
  measureTableCommit = function measureTableCommit(
    measure: TableCommitMeasure,
  ): void {
    // Playwright can collect every commit instead of sampling the panel.
    try {
      performance.measure("noteharbor:table-commit", {
        detail: commitMeasureDetail(measure),
        end: measure.startTime + measure.actualDuration,
        start: measure.startTime,
      });
    } catch {
      // User Timing options are missing in older engines; the panel still
      // Reports the same numbers.
    }
  },
  PERF_ROWS_KEY = "__noteHarborPerformanceRows",
  performanceGlobal = function performanceGlobal(): PerformanceGlobal {
    return globalThis;
  },
  // Re-registered by the mount effect after StrictMode's simulated unmount.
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
  paintValue = function paintValue(
    reference: PerformanceContext["durationReference"],
    value: string,
  ): void {
    if (reference.current) {
      Reflect.set(reference.current, "textContent", value);
    }
  },
  paintPerformanceValues = function paintPerformanceValues(
    durationReference: PerformanceContext["durationReference"],
    rowsReference: PerformanceContext["rowsReference"],
    latestReference: PerformanceContext["latestReference"],
  ): void {
    paintValue(durationReference, latestReference.current.duration);
    paintValue(rowsReference, latestReference.current.rows);
  },
  removePerformanceRowSet = function removePerformanceRowSet(
    rows: Readonly<Set<number>>,
  ): void {
    if (performanceGlobal().__noteHarborPerformanceRows === rows) {
      delete performanceGlobal().__noteHarborPerformanceRows;
    }
  },
  usePerformanceEffect = function usePerformanceEffect(
    context: PerformanceContext,
  ): void {
    const { durationReference, latestReference, rows, rowsReference } = context;
    useEffect(() => {
      registerRowSet(rows);
      paintPerformanceValues(durationReference, rowsReference, latestReference);
      return (): void => {
        removePerformanceRowSet(rows);
      };
    }, [durationReference, latestReference, rows, rowsReference]);
  },
  profilerArgumentValues = function profilerArgumentValues(
    arguments_: ProfilerArguments,
  ): ProfilerFields {
    const [id, phase, actualDuration, baseDuration, startTime] = arguments_;
    return { actualDuration, baseDuration, id, phase, startTime };
  },
  recordCommitMetrics = function recordCommitMetrics(
    context: PerformanceContext,
    options: CommitUpdateOptions,
  ): void {
    const burst = updateCommitBurst({
      actualDuration: options.actualDuration,
      burstRef: context.burstReference,
      renderedRowIds: options.renderedRowIds,
    });
    Reflect.set(context.latestReference, "current", {
      duration: `${burst.duration.toFixed(1)} ms`,
      rows: `${burst.rowIds.size} rows`,
    });
    paintPerformanceValues(
      context.durationReference,
      context.rowsReference,
      context.latestReference,
    );
  },
  useProfilerRenderHandler = function useProfilerRenderHandler(
    context: PerformanceContext,
  ): (...arguments_: ProfilerArguments) => void {
    return (...arguments_: ProfilerArguments): void => {
      const fields = profilerArgumentValues(arguments_),
        renderedRowIds = [...context.rows],
        renderedRows = renderedRowIds.length;
      context.rows.clear();
      recordCommitMetrics(context, {
        actualDuration: fields.actualDuration,
        renderedRowIds,
      });
      measureTableCommit({ ...fields, rows: renderedRows });
    };
  },
  usePerformanceModel = function usePerformanceModel(): PerformanceModel {
    const rows = useMemo(() => initialRowSet(), []),
      durationReference = useRef<HTMLSpanElement | null>(null),
      rowsReference = useRef<HTMLSpanElement | null>(null),
      latestReference = useRef({ duration: "-", rows: "- rows" }),
      burstReference = useRef<CommitBurst | undefined>(undefined),
      context: PerformanceContext = {
        burstReference,
        durationReference,
        latestReference,
        rows,
        rowsReference,
      };
    usePerformanceEffect(context);
    return {
      context,
      handleProfilerRender: useProfilerRenderHandler(context),
    };
  },
  TablePerformanceOverlay = function TablePerformanceOverlay({
    children,
  }: TablePerformanceOverlayProperties): JSX.Element {
    const model = usePerformanceModel();
    return (
      <>
        <Profiler id="notes-table" onRender={model.handleProfilerRender}>
          {children}
        </Profiler>
        <PerformanceOverlayPanel context={model.context} />
      </>
    );
  },
  ShowcasePerformanceOverlay = function ShowcasePerformanceOverlay({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    const model = usePerformanceModel();
    return (
      <Profiler id="showcase" onRender={model.handleProfilerRender}>
        {children}
      </Profiler>
    );
  },
  tablePerformanceOverlayModule = {
    PERF_ROWS_KEY,
    ShowcasePerformanceOverlay,
    TablePerformanceOverlay,
  } as const;

export default tablePerformanceOverlayModule;
