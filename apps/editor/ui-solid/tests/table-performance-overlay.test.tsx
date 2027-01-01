/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-ternary, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-assignment, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, vitest/max-expects, vitest/padding-around-all -- Overlay contract tests drive reactive row updates, bursts, lifecycle, and measurement fallback. */
import { createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "./support/solid-testing-library";
import performanceRowsModule from "../src/lib/performance-rows";
import runWithSetupModule from "./support/run-with-setup";
import tablePerformanceOverlayModule from "../src/components/table-performance-overlay";
import userEvent from "@testing-library/user-event";

const { PERF_ROWS_KEY, TablePerformanceOverlay, ShowcasePerformanceOverlay } =
    tablePerformanceOverlayModule,
  { reportPerformanceRow } = performanceRowsModule,
  BURST_SEPARATION_MS = 250,
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    });
  },
  RowProbe = function RowProbe(): JSX.Element {
    const [rowId, setRowId] = createSignal(1);
    createEffect(
      () => rowId(),
      (currentId: number): void => {
        reportPerformanceRow(currentId);
      },
    );
    return (
      <button
        onClick={(): void => {
          setRowId((current) => current + 1);
        }}
        type="button"
      >
        row {rowId()}
      </button>
    );
  },
  StableRowRow = function StableRowRow(properties: {
    readonly rowId: number;
  }): JSX.Element {
    createEffect(
      () => properties.rowId,
      (currentId: number): void => {
        reportPerformanceRow(currentId);
      },
    );
    return <span>stable row {properties.rowId}</span>;
  },
  BurstProbe = function BurstProbe(): JSX.Element {
    const [tick, setTick] = createSignal(0),
      [extra, setExtra] = createSignal(0);
    return (
      <>
        <button
          onClick={(): void => {
            setTick((current) => current + 1);
            setTimeout((): void => {
              setExtra((current) => current + 1);
            }, 0);
          }}
          type="button"
        >
          bump
        </button>
        <span>{extra() > 0 ? "extra" : "idle"}</span>
        <StableRowRow rowId={tick()} />
      </>
    );
  },
  waitBurstGap = async function waitBurstGap(): Promise<unknown> {
    return new Promise((resolve) => {
      setTimeout(resolve, BURST_SEPARATION_MS);
    });
  },
  durationValue = function durationValue(
    container: HTMLElement,
  ): string | undefined {
    return container.querySelector(".table-perf-overlay-duration")?.textContent;
  },
  rowsValue = function rowsValue(container: HTMLElement): string | undefined {
    return container.querySelector(".table-perf-overlay-rows")?.textContent;
  },
  renderOverlay = function renderOverlay(
    child: JSX.Element,
  ): ReturnType<typeof render> {
    return render(() => (
      <TablePerformanceOverlay>{child}</TablePerformanceOverlay>
    ));
  },
  runReportsCommit = async function runReportsCommit(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderOverlay(<RowProbe />);

    expect(
      screen.getByRole("status", { name: "Table performance" }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(rowsValue(container)).toBe("1 rows");
    });
    expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);

    await waitBurstGap();
    await user.click(screen.getByRole("button", { name: "row 1" }));

    await waitFor(() => {
      expect(rowsValue(container)).toBe("1 rows");
    });
    expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);
  },
  runBurstCommit = async function runBurstCommit(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderOverlay(<BurstProbe />);
    await waitFor(() => {
      expect(rowsValue(container)).toBe("1 rows");
    });
    expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);

    await waitBurstGap();
    await user.click(screen.getByRole("button", { name: "bump" }));

    await waitFor(() => {
      expect(screen.getByText("extra")).toBeInTheDocument();
    });
    expect(rowsValue(container)).toBe("1 rows");
  },
  runSharedSetLifecycle = function runSharedSetLifecycle(): void {
    const existing = new Set<number>([7]);
    Reflect.set(globalThis, PERF_ROWS_KEY, existing);
    const { unmount } = renderOverlay(<span>body</span>);
    const globals = globalThis as typeof globalThis & Record<string, unknown>;

    expect(globals[PERF_ROWS_KEY]).toBe(existing);

    unmount();

    expect(globals[PERF_ROWS_KEY]).toBeUndefined();
  },
  runFreshSetLifecycle = function runFreshSetLifecycle(): void {
    const { unmount } = renderOverlay(<span>body</span>);
    const globals = globalThis as typeof globalThis & Record<string, unknown>;

    expect(globals[PERF_ROWS_KEY]).toBeInstanceOf(Set);

    unmount();

    expect(globals[PERF_ROWS_KEY]).toBeUndefined();
  },
  runShowcaseOverlay = function runShowcaseOverlay(): void {
    const { unmount } = render(() => (
      <ShowcasePerformanceOverlay>
        <span>showcase body</span>
      </ShowcasePerformanceOverlay>
    ));

    expect(screen.getByText("showcase body")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
    unmount();
  },
  TwoRowProbe = function TwoRowProbe(): JSX.Element {
    createEffect(
      () => 0,
      (): void => {
        reportPerformanceRow(1);
        reportPerformanceRow(2);
      },
    );
    return <span>two rows</span>;
  },
  runTwoRowsInOneCommit =
    async function runTwoRowsInOneCommit(): Promise<void> {
      const { container } = renderOverlay(<TwoRowProbe />);

      await waitFor(() => {
        expect(rowsValue(container)).toBe("2 rows");
      });
      expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);
    },
  runBurstAccumulation = async function runBurstAccumulation(): Promise<void> {
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    try {
      const { container } = renderOverlay(<RowProbe />);

      await waitFor(() => {
        expect(rowsValue(container)).toBe("1 rows");
      });

      now = 1100;
      fireEvent.click(screen.getByRole("button", { name: "row 1" }));

      await waitFor(() => {
        expect(rowsValue(container)).toBe("2 rows");
      });
      expect(durationValue(container)).toBe("0.0 ms");
    } finally {
      vi.restoreAllMocks();
    }
  },
  runMissingRowSet = function runMissingRowSet(): void {
    const globals = globalThis as typeof globalThis & Record<string, unknown>;
    expect(globals[PERF_ROWS_KEY]).toBeUndefined();
    reportPerformanceRow(3);
    expect(globals[PERF_ROWS_KEY]).toBeUndefined();
  },
  runDevelopmentDisabled = function runDevelopmentDisabled(): void {
    const rows = new Set<number>();
    Reflect.set(globalThis, PERF_ROWS_KEY, rows);
    vi.stubEnv("DEV", false);
    try {
      reportPerformanceRow(7);
    } finally {
      vi.unstubAllEnvs();
    }

    expect(rows.size).toBe(0);
  },
  runUnmountBeforeFlush =
    async function runUnmountBeforeFlush(): Promise<void> {
      const { unmount } = renderOverlay(<span>body</span>),
        globals = globalThis as typeof globalThis & Record<string, unknown>;

      await waitFor(() => {
        expect(globals[PERF_ROWS_KEY]).toBeInstanceOf(Set);
      });

      reportPerformanceRow(5);
      unmount();
      await Promise.resolve();

      expect(globals[PERF_ROWS_KEY]).toBeUndefined();
    },
  runMeasureFailure = async function runMeasureFailure(): Promise<void> {
    Object.defineProperty(performance, "measure", {
      configurable: true,
      value: vi.fn(() => {
        throw new Error("unsupported measure");
      }),
      writable: true,
    });
    try {
      const { container } = renderOverlay(<RowProbe />);

      await waitFor(() => {
        expect(rowsValue(container)).toBe("1 rows");
      });
      expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);
    } finally {
      Reflect.deleteProperty(performance, "measure");
    }
  },
  runMeasureSuccess = async function runMeasureSuccess(): Promise<void> {
    const measure = vi.fn();
    Object.defineProperty(performance, "measure", {
      configurable: true,
      value: measure,
      writable: true,
    });
    try {
      const { container } = renderOverlay(<RowProbe />);

      await waitFor(() => {
        expect(rowsValue(container)).toBe("1 rows");
      });
      expect(measure).toHaveBeenCalledWith(
        "noteharbor:table-commit",
        expect.objectContaining({
          detail: expect.objectContaining({
            id: "notes-table",
            phase: "update",
            rows: 1,
          }),
        }),
      );
      expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);
    } finally {
      Reflect.deleteProperty(performance, "measure");
    }
  };

describe("table perf overlay", () => {
  test("reports duration and rendered rows for each burst", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runReportsCommit);
  });

  test("a zero-row follow-up update does not clear rows rendered in its burst", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runBurstCommit);
  });

  test("reuses and removes an existing row set across its lifecycle", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runSharedSetLifecycle);
  });

  test("registers and removes a fresh row set across mount and unmount", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runFreshSetLifecycle);
  });

  test("showcase overlay renders children without a panel", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runShowcaseOverlay);
  });

  test("records a User Timing measure for each commit", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runMeasureSuccess);
  });

  test("keeps painting values when User Timing measure is unsupported", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runMeasureFailure);
  });

  test("coalesces multiple row reports into one rendered count", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runTwoRowsInOneCommit);
  });

  test("accumulates row reports that land inside one burst window", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runBurstAccumulation);
  });

  test("ignores a report whose flush lands after unmount", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runUnmountBeforeFlush);
  });

  test("ignores row reports when no performance set exists", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runMissingRowSet);
  });

  test("skips row reporting when dev profiling is off", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runDevelopmentDisabled);
  });
});
