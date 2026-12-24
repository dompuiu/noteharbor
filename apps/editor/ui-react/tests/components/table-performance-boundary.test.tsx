import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import TablePerformanceBoundary from "../../src/components/table-performance-boundary";

// Counts how many times the lazy overlay module is actually imported. The
// Boundary must not pull in the Profiler when the flag is off.
const overlayModule = vi.hoisted(() => ({ loads: 0 })),
  renderAt = function renderAt(entry: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[entry]}>
        <TablePerformanceBoundary>
          <div data-testid="table-body">the table</div>
        </TablePerformanceBoundary>
      </MemoryRouter>,
    );
  },
  FakeTablePerformanceOverlay = function FakeTablePerformanceOverlay({
    children,
  }: {
    readonly children?: LockedReactNode;
  }): JSX.Element {
    return <div data-testid="table-perf-overlay">{children}</div>;
  },
  runUntouched = function runUntouched(): void {
    renderAt("/catalog/collections/1/view");

    expect(screen.getByTestId("table-body")).toBeInTheDocument();
    expect(screen.queryByTestId("table-perf-overlay")).toBeNull();
    // The overlay module, and with it React's Profiler wrapper, was never
    // Imported at all.
    expect(overlayModule.loads).toBe(0);
  },
  runWithFlag = async function runWithFlag(): Promise<void> {
    renderAt("/catalog/collections/1/view?perf");

    await expect(
      screen.findByTestId("table-perf-overlay"),
    ).resolves.toBeInTheDocument();
    expect(screen.getByTestId("table-body")).toBeInTheDocument();
    expect(overlayModule.loads).toBe(1);
  },
  runOtherQuery = function runOtherQuery(): void {
    renderAt("/catalog/collections/1/view?performance=1");

    expect(screen.queryByTestId("table-perf-overlay")).toBeNull();
  };

vi.mock("../../src/components/table-performance-overlay", () => {
  overlayModule.loads += 1;

  return {
    default: {
      TablePerformanceOverlay: FakeTablePerformanceOverlay,
    },
  };
});

describe("table perf boundary", () => {
  test("renders the table untouched and imports no profiler without the flag", () => {
    expect.hasAssertions();

    runUntouched();
  });

  test("wraps the table in the readout when the URL carries ?perf", async () => {
    expect.hasAssertions();

    await runWithFlag();
  });

  test("a query value other than the perf flag does not switch it on", () => {
    expect.hasAssertions();

    runOtherQuery();
  });
});
