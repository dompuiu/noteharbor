/* oxlint-disable eslint/max-lines-per-function -- Controller harness wires providers, router, and probe. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import createSidebarController from "../src/components/sidebar-controller";
import noop from "./support/noop";
import showcasesModule from "../src/lib/showcases";
import solidHarness from "./support/solid-harness";
import toastModule from "../src/components/toast";

const { reorderCollections, getCollections, getShowcases } = apiModule,
  { CollectionsProvider } = collectionsModule,
  { ShowcasesProvider } = showcasesModule,
  { ToastProvider } = toastModule,
  { resolveStagedWrites } = solidHarness,
  state: {
    controller: ReturnType<typeof createSidebarController> | undefined;
  } = { controller: undefined },
  Probe = function Probe(): JSX.Element {
    state.controller = createSidebarController({ focusPage: noop });
    return <output data-testid="controller-probe">probe</output>;
  },
  routes = defineRoutes([{ component: Probe, path: "*" }]),
  renderController = function renderController(): void {
    const Router = createRouter({
      history: memoryHistory("/catalog/collections/1/view"),
      routes,
      scrollRestoration: false,
    });

    render(() => {
      const controllerView = (
        <CollectionsProvider>
          <ShowcasesProvider>
            <ToastProvider>
              <Router>
                {(
                  properties: Readonly<{
                    readonly children?: ReadonlyContent;
                  }>,
                ) => {
                  const content = <>{properties.children}</>;
                  return content;
                }}
              </Router>
            </ToastProvider>
          </ShowcasesProvider>
        </CollectionsProvider>
      );
      return controllerView;
    });
  },
  requireController = function requireController(): ReturnType<
    typeof createSidebarController
  > {
    if (!state.controller) {
      throw new Error("Sidebar controller is not mounted.");
    }
    return state.controller;
  },
  runController = async function runController(): Promise<void> {
    renderController();
    await screen.findByTestId("controller-probe");
    await resolveStagedWrites();
    const controller = requireController();

    expect(controller.stopIndex("missing")).toBe(0);

    await controller.moveRow(
      {
        collectionId: 99,
        icon: "banknote",
        key: "missing",
        label: "Missing",
      },
      1,
    );
    await resolveStagedWrites();

    expect(reorderCollections).not.toHaveBeenCalled();
  };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

describe("sidebar controller edge cases", () => {
  test("returns zero for unknown rows and ignores no-op moves", async () => {
    expect.hasAssertions();

    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });

    await runController();
  });
});
