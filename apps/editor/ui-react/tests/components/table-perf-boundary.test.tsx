import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import TablePerfBoundary from "../../src/components/table-perf-boundary";

// Counts how many times the lazy overlay module is actually imported. The
// Boundary must not pull in the Profiler when the flag is off.
const overlayModule = vi.hoisted(() => ({ loads: 0 })),
  renderAt = function renderAt(entry: string) {
    return render(
      <MemoryRouter initialEntries={[entry]}>
        <TablePerfBoundary>
          <div data-testid="table-body">the table</div>
        </TablePerfBoundary>
      </MemoryRouter>,
    );
  };

vi.mock("../../src/components/table-perf-overlay", () => {
  overlayModule.loads += 1;

  return {
    default: {
      // eslint-disable-next-line func-name-matching -- named mock keeps stack traces readable
      TablePerfOverlay: function FakeTablePerfOverlay({
        children,
      }: {
        children?: ReactNode;
      }) {
        return <div data-testid="table-perf-overlay">{children}</div>;
      },
    },
  };
});

describe("table perf boundary", () => {
  test("renders the table untouched and imports no profiler without the flag", () => {
    expect.hasAssertions();

    renderAt("/catalog/collections/1/view");

    expect(screen.getByTestId("table-body")).toBeInTheDocument();
    expect(screen.queryByTestId("table-perf-overlay")).toBeNull();
    // The overlay module, and with it React's Profiler wrapper, was never
    // Imported at all.
    expect(overlayModule.loads).toBe(0);
  });

  test("wraps the table in the readout when the URL carries ?perf", async () => {
    expect.hasAssertions();

    renderAt("/catalog/collections/1/view?perf");

    await expect(
      screen.findByTestId("table-perf-overlay"),
    ).resolves.toBeInTheDocument();
    expect(screen.getByTestId("table-body")).toBeInTheDocument();
    expect(overlayModule.loads).toBe(1);
  });

  test("a query value other than the perf flag does not switch it on", () => {
    expect.hasAssertions();

    renderAt("/catalog/collections/1/view?performance=1");

    expect(screen.queryByTestId("table-perf-overlay")).toBeNull();
  });
});
