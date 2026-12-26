import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import ShowcasePerformanceBoundary from "../../src/components/showcase-performance-boundary";

const overlayModule = vi.hoisted(() => ({ loads: 0 })),
  renderAt = function renderAt(entry: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[entry]}>
        <ShowcasePerformanceBoundary>
          <div data-testid="showcase-body">the showcase</div>
        </ShowcasePerformanceBoundary>
      </MemoryRouter>,
    );
  },
  FakeShowcasePerformanceOverlay = function FakeShowcasePerformanceOverlay({
    children,
  }: {
    readonly children?: LockedReactNode;
  }): JSX.Element {
    return <div data-testid="showcase-perf-overlay">{children}</div>;
  },
  runWithoutFlag = function runWithoutFlag(): void {
    renderAt("/portfolio/showcases/1/view");

    expect(screen.getByTestId("showcase-body")).toBeInTheDocument();
    expect(screen.queryByTestId("showcase-perf-overlay")).toBeNull();
    expect(overlayModule.loads).toBe(0);
  },
  runWithFlag = async function runWithFlag(): Promise<void> {
    renderAt("/portfolio/showcases/1/view?perf");

    await expect(
      screen.findByTestId("showcase-perf-overlay"),
    ).resolves.toBeInTheDocument();
    expect(screen.getByTestId("showcase-body")).toBeInTheDocument();
    expect(overlayModule.loads).toBe(1);
  },
  runOtherQuery = function runOtherQuery(): void {
    renderAt("/portfolio/showcases/1/view?performance=1");

    expect(screen.queryByTestId("showcase-perf-overlay")).toBeNull();
  };

vi.mock("../../src/components/table-performance-overlay", () => {
  overlayModule.loads += 1;

  return {
    default: {
      ShowcasePerformanceOverlay: FakeShowcasePerformanceOverlay,
    },
  };
});

describe("showcase perf boundary", () => {
  test("renders the showcase untouched without the perf flag", () => {
    expect.hasAssertions();

    runWithoutFlag();
  });

  test("wraps the showcase in the profiler when the URL carries ?perf", async () => {
    expect.hasAssertions();

    await runWithFlag();
  });

  test("ignores other performance query values", () => {
    expect.hasAssertions();

    runOtherQuery();
  });
});
