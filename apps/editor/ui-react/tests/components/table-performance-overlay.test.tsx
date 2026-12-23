import { type JSX, StrictMode, memo, useState } from "react";
import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import tablePerformanceOverlayModule from "../../src/components/table-performance-overlay";
import userEvent from "@testing-library/user-event";

const { PERF_ROWS_KEY, TablePerformanceOverlay } =
    tablePerformanceOverlayModule,
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    });
  },
  StableRowRow = function StableRowRow({
    rowId,
  }: {
    readonly rowId: number;
  }): JSX.Element {
    globalThis[PERF_ROWS_KEY]?.add(rowId);
    return <span>stable row {rowId}</span>;
  },
  StableRow = memo(StableRowRow),
  BURST_SEPARATION_MS = 250,
  // Stands in for a note row: it announces the id exactly the way NoteRow does
  // And re-renders only when its own state changes.
  Probe = function Probe(): JSX.Element {
    const [rowId, setRowId] = useState(1);
    globalThis[PERF_ROWS_KEY]?.add(rowId);

    return (
      <button
        type="button"
        onClick={() => {
          setRowId(rowId + 1);
        }}
      >
        row {rowId}
      </button>
    );
  },
  // A click renders the memoized row once, then schedules a follow-up commit
  // That re-renders only its parent: the second commit renders zero rows, like
  // The trailing commits seen in the real table.
  BurstProbe = function BurstProbe(): JSX.Element {
    const [tick, setTick] = useState(0),
      [extra, setExtra] = useState(0);

    let content = "idle";
    if (extra) {
      content = "extra";
    }
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setTick(tick + 1);
            setTimeout(() => {
              setExtra((value) => value + 1);
            }, 0);
          }}
        >
          bump
        </button>
        <span>{content}</span>
        <StableRow rowId={tick} />
      </>
    );
  },
  StableProbe = function StableProbe(): JSX.Element {
    const [tick, setTick] = useState(0);
    globalThis[PERF_ROWS_KEY]?.add(1);

    return (
      <button
        type="button"
        onClick={() => {
          setTick(tick + 1);
        }}
      >
        stable {tick}
      </button>
    );
  },
  durationValue = function durationValue(
    container: LockedHTMLElement,
  ): string | undefined {
    return container.querySelector(".table-perf-overlay-duration")?.textContent;
  },
  rowsValue = function rowsValue(
    container: LockedHTMLElement,
  ): string | undefined {
    return container.querySelector(".table-perf-overlay-rows")?.textContent;
  },
  wait = async function wait(): Promise<unknown> {
    return new Promise((resolve) => {
      setTimeout(resolve, BURST_SEPARATION_MS);
    });
  };

describe("table perf overlay", () => {
  test("reports the last commit duration and the rows that commit rendered", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = render(
          <TablePerformanceOverlay>
            <Probe />
          </TablePerformanceOverlay>,
        );

      expect(
        screen.getByRole("status", { name: "Table performance" }),
      ).toBeInTheDocument();

      await waitFor(() => {
        expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);
      });

      expect(rowsValue(container)).toBe("1 rows");

      // A pause separates the click into its own burst; the new commit rendered
      // One row again, not the accumulated total.
      await wait();
      await user.click(screen.getByRole("button", { name: "row 1" }));

      expect(rowsValue(container)).toBe("1 rows");
      expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);
    });
  });

  test("a zero-row follow-up commit does not hide rows rendered in its burst", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = render(
          <TablePerformanceOverlay>
            <BurstProbe />
          </TablePerformanceOverlay>,
        );

      await waitFor(() => {
        expect(rowsValue(container)).toBe("1 rows");
      });

      expect(durationValue(container)).toMatch(/^\d+\.\d ms$/);

      await wait();
      await user.click(screen.getByRole("button", { name: "bump" }));

      // The click's first commit rendered the memoized row; the deferred follow-up
      // Commit rendered zero rows but stays in the same burst.
      await waitFor(() => {
        expect(screen.getByText("extra")).toBeInTheDocument();
      });

      expect(rowsValue(container)).toBe("1 rows");
    });
  });

  test("keeps its row counter registered across StrictMode effect reruns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = render(
          <StrictMode>
            <TablePerformanceOverlay>
              <StableProbe />
            </TablePerformanceOverlay>
          </StrictMode>,
        );

      expect(globalThis[PERF_ROWS_KEY]).toBeInstanceOf(Set);

      await waitFor(() => {
        expect(rowsValue(container)).toBe("1 rows");
      });

      await wait();
      await user.click(screen.getByRole("button", { name: "stable 0" }));

      expect(globalThis[PERF_ROWS_KEY]).toBeInstanceOf(Set);
      expect(rowsValue(container)).toBe("1 rows");
    });
  });

  test("removes its row counter global when it unmounts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { unmount } = render(
        <TablePerformanceOverlay>
          <Probe />
        </TablePerformanceOverlay>,
      );

      expect(globalThis[PERF_ROWS_KEY]).toBeInstanceOf(Set);

      unmount();

      expect(globalThis[PERF_ROWS_KEY]).toBeUndefined();
    });
  });
});
