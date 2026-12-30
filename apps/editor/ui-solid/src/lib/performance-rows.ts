interface PerformanceRowsModule {
  readonly PERF_ROWS_KEY: "__noteHarborPerformanceRows";
  readonly hasPerformanceReportingHook: () => boolean;
  readonly reportPerformanceRow: (rowId: number) => void;
  readonly setPerformanceCommitListener: (
    listener: (() => void) | undefined,
  ) => void;
}

const PERF_ROWS_KEY = "__noteHarborPerformanceRows" as const,
  performanceRows = function performanceRows(): Set<number> | undefined {
    return (
      globalThis as typeof globalThis & {
        __noteHarborPerformanceRows?: Set<number>;
      }
    ).__noteHarborPerformanceRows;
  },
  state: { listener: (() => void) | undefined } = { listener: undefined },
  performanceRowsModule: PerformanceRowsModule = {
    PERF_ROWS_KEY,
    hasPerformanceReportingHook:
      function hasPerformanceReportingHook(): boolean {
        return performanceRows() !== undefined;
      },
    reportPerformanceRow: function reportPerformanceRow(rowId: number): void {
      if (!import.meta.env.DEV) {
        return;
      }
      const rows = performanceRows();
      if (!rows) {
        return;
      }
      rows.add(rowId);
      state.listener?.();
    },
    setPerformanceCommitListener: function setPerformanceCommitListener(
      listener: (() => void) | undefined,
    ): void {
      state.listener = listener;
    },
  };

export default performanceRowsModule;
