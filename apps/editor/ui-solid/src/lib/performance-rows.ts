interface PerformanceRowsModule {
  readonly PERF_ROWS_KEY: "__noteHarborPerformanceRows";
  readonly reportPerformanceRow: (rowId: number) => void;
  readonly setPerformanceCommitListener: (
    listener: (() => void) | undefined,
  ) => void;
}

const PERF_ROWS_KEY = "__noteHarborPerformanceRows" as const,
  state: { listener: (() => void) | undefined } = { listener: undefined },
  performanceRowsModule: PerformanceRowsModule = {
    PERF_ROWS_KEY,
    reportPerformanceRow: function reportPerformanceRow(rowId: number): void {
      if (!import.meta.env.DEV) {
        return;
      }
      const rows = (
        globalThis as typeof globalThis & {
          __noteHarborPerformanceRows?: Set<number>;
        }
      ).__noteHarborPerformanceRows;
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
