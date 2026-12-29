/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-imports, unicorn/consistent-function-scoping, unicorn-js/consistent-arrow-return-style, vitest/padding-around-all -- Table boundary tests render routed paths and toggle dev mode. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import { render, screen } from "./support/solid-testing-library";
import TablePerformanceBoundary from "../src/components/table-performance-boundary";
import solidHarness from "./support/solid-harness";

const overlayModule = vi.hoisted(() => ({ loads: 0 }));

const { resolveStagedWrites } = solidHarness,
  renderAt = function renderAt(
    entry: string,
    Boundary: typeof TablePerformanceBoundary = TablePerformanceBoundary,
  ): ReturnType<typeof render> {
    const BoundaryRoute = function BoundaryRoute(): JSX.Element {
        return (
          <Boundary>
            <div data-testid="table-body">the table</div>
          </Boundary>
        );
      },
      Router = createRouter({
        history: memoryHistory(entry),
        routes: defineRoutes([{ component: BoundaryRoute, path: "*" }]),
        scrollRestoration: false,
      });
    return render(() => (
      <Router>
        {(
          routeProperties: Readonly<{ readonly children?: ReadonlyContent }>,
        ) => {
          const content = <>{routeProperties.children}</>;
          return content;
        }}
      </Router>
    ));
  },
  runWithoutFlag = function runWithoutFlag(): void {
    renderAt("/catalog/collections/1/view");

    expect(screen.getByTestId("table-body")).toBeInTheDocument();
    expect(screen.queryByTestId("table-perf-overlay")).toBeNull();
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
  },
  runProductionDisabled =
    async function runProductionDisabled(): Promise<void> {
      vi.resetModules();
      vi.stubEnv("DEV", false);
      try {
        const { default: ProductionBoundary } =
          await import("../src/components/table-performance-boundary");
        renderAt("/catalog/collections/1/view?perf", ProductionBoundary);
        await resolveStagedWrites();

        expect(screen.getByTestId("table-body")).toBeInTheDocument();
        expect(screen.queryByTestId("table-perf-overlay")).toBeNull();
      } finally {
        vi.unstubAllEnvs();
        vi.resetModules();
      }
    };

vi.mock("../src/components/table-performance-overlay", async () => {
  overlayModule.loads += 1;
  const { default: FakeTablePerformanceOverlay } =
    await import("./support/table-performance-overlay");

  return {
    default: {
      TablePerformanceOverlay: FakeTablePerformanceOverlay,
    },
  };
});

describe("table perf boundary", () => {
  test("renders the table untouched without the perf flag", () => {
    expect.hasAssertions();
    runWithoutFlag();
  });

  test("wraps the table in the readout when the URL carries ?perf", async () => {
    expect.hasAssertions();
    await runWithFlag();
  });

  test("ignores other performance query values", () => {
    expect.hasAssertions();
    runOtherQuery();
  });

  test("never imports the overlay when dev-only profiling is off", async () => {
    expect.hasAssertions();
    await runProductionDisabled();
  });
});
