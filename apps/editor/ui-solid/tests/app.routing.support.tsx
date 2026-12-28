import { memoryHistory, useLocation } from "@solidjs/router";
import { render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import appRouterModule from "../src/app-router";
import fixturesModule from "./support/fixtures";
import preferencesModule from "../src/lib/preferences";
import routesModule from "../src/lib/routes";
import shellModule from "../src/components/app-shell";
import { vi } from "vitest";

const { getAllNotes, getCollections, getHealth, getShowcases } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  { Shell } = shellModule,
  { PreferencesContext } = preferencesModule,
  { createAppRouter } = appRouterModule,
  { makeCollection } = fixturesModule,
  EDITED_NOTE_ID = 7,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  RoutedShellContent = function RoutedShellContent(properties: {
    readonly children?: ReadonlyContent;
  }): JSX.Element {
    return <Shell>{properties.children}</Shell>;
  },
  // eslint-disable-next-line max-lines-per-function -- test harness wires the router, providers, and probe.
  renderAt = function renderAt(
    path: string,
    preferencesReady?: UiTypes.PreferencesReady,
  ): ReturnType<typeof render> {
    // eslint-disable-next-line max-lines-per-function -- test render callback wires the router tree.
    return render(() => {
      const Router = createAppRouter(memoryHistory(path)),
        shell = (
          <PreferencesContext value={{ ready: preferencesReady }}>
            <Router>
              {(
                routeProperties: Readonly<{
                  readonly children?: ReadonlyContent;
                }>,
              ) => {
                const content = (
                  <>
                    <LocationProbe />
                    <RoutedShellContent>
                      {routeProperties.children}
                    </RoutedShellContent>
                  </>
                );
                return content;
              }}
            </Router>
          </PreferencesContext>
        );
      return shell;
    });
  },
  currentPath = function currentPath(): string {
    const content = screen.getByTestId("pathname").textContent;
    return content;
  },
  connectionError = function connectionError(
    reason: string,
  ): Error & { reason: string } {
    const error = new Error("Request failed.");
    return Object.assign(error, { reason });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    if (typeof getAllNotes === "function") {
      vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });
    }
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
  },
  routingSupport = {
    CATALOG_ROUTES,
    EDITED_NOTE_ID,
    connectionError,
    currentPath,
    renderAt,
    setupTest,
  };

export default routingSupport;
