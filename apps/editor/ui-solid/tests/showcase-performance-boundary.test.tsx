/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, unicorn/consistent-function-scoping -- Boundary cases render nested routes with shared router helpers. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "./support/solid-testing-library";
import type { JSX } from "@solidjs/web";
import ShowcasePerformanceBoundary from "../src/components/showcase-performance-boundary";
import solidHarness from "./support/solid-harness";

const overlayModule = vi.hoisted(() => ({ loads: 0 }));

// eslint-disable-next-line one-var -- Hoisted mock state stays in its own declaration.
const { resolveStagedWrites } = solidHarness,
  renderAt = function renderAt(entry: string): ReturnType<typeof render> {
    const BoundaryRoute = function BoundaryRoute(): JSX.Element {
        return (
          <ShowcasePerformanceBoundary>
            <div data-testid="showcase-body">the showcase</div>
          </ShowcasePerformanceBoundary>
        );
      },
      Router = createRouter({
        history: memoryHistory(entry),
        routes: defineRoutes([{ component: BoundaryRoute, path: "*" }]),
        scrollRestoration: false,
      });
    return render(() => {
      const view = (
        <Router>
          {(
            routeProperties: Readonly<{ readonly children?: ReadonlyContent }>,
          ) => {
            const content = <>{routeProperties.children}</>;
            return content;
          }}
        </Router>
      );
      return view;
    });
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
  },
  runProductionDisabled =
    async function runProductionDisabled(): Promise<void> {
      vi.resetModules();
      vi.stubEnv("DEV", false);
      try {
        const { default: ProductionBoundary } =
            await import("../src/components/showcase-performance-boundary"),
          ProductionRoute = function ProductionRoute(): JSX.Element {
            return (
              <ProductionBoundary>
                <div data-testid="showcase-body">the showcase</div>
              </ProductionBoundary>
            );
          },
          Router = createRouter({
            history: memoryHistory("/portfolio/showcases/1/view?perf"),
            routes: defineRoutes([{ component: ProductionRoute, path: "*" }]),
            scrollRestoration: false,
          });
        render(() => {
          const view = (
            <Router>
              {(
                routeProperties: Readonly<{
                  readonly children?: ReadonlyContent;
                }>,
              ) => {
                const content = <>{routeProperties.children}</>;
                return content;
              }}
            </Router>
          );
          return view;
        });
        await resolveStagedWrites();

        expect(screen.getByTestId("showcase-body")).toBeInTheDocument();
        expect(screen.queryByTestId("showcase-perf-overlay")).toBeNull();
      } finally {
        vi.unstubAllEnvs();
        vi.resetModules();
      }
    };

vi.mock("../src/components/table-performance-overlay", async () => {
  overlayModule.loads += 1;
  const { default: FakeShowcasePerformanceOverlay } =
    await import("./support/showcase-performance-overlay");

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

  test("never imports the overlay when dev-only profiling is off", async () => {
    expect.hasAssertions();

    await runProductionDisabled();
  });
});
