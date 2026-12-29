/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Test harness mounts the real app router and shell for screen tests. */
import {
  type RouterHistory,
  browserHistory,
  memoryHistory,
  useLocation,
} from "@solidjs/router";
import { render } from "./solid-testing-library";
import type { JSX } from "@solidjs/web";
import appRouterModule from "../../src/app-router";
import preferencesModule from "../../src/lib/preferences";

const { createAppRouter } = appRouterModule,
  { PreferencesContext } = preferencesModule,
  LocationProbes = function LocationProbes(): JSX.Element {
    const location = useLocation();
    return (
      <>
        <output data-testid="pathname">{location.pathname}</output>
        <output data-testid="search">{location.search}</output>
        <output data-testid="hash">{location.hash}</output>
      </>
    );
  },
  renderWithHistory = function renderWithHistory(
    history: RouterHistory,
    renderShell: (children: () => ReadonlyContent) => JSX.Element,
    probe: () => JSX.Element,
  ): ReturnType<typeof render> {
    return render(() => {
      const Router = createAppRouter(history),
        content = (
          <PreferencesContext value={{}}>
            <Router>
              {(
                routeProperties: Readonly<{
                  readonly children?: ReadonlyContent;
                }>,
              ) => {
                const routed = (
                  <>
                    {probe()}
                    {renderShell(() => routeProperties.children)}
                  </>
                );
                return routed;
              }}
            </Router>
          </PreferencesContext>
        );
      return content;
    });
  },
  renderShowcaseRoute = function renderShowcaseRoute(
    path: string,
    renderShell: (children: () => ReadonlyContent) => JSX.Element,
    probe: () => JSX.Element = LocationProbes,
  ): ReturnType<typeof render> {
    return renderWithHistory(memoryHistory(path), renderShell, probe);
  },
  renderShowcaseBrowserRoute = function renderShowcaseBrowserRoute(
    renderShell: (children: () => ReadonlyContent) => JSX.Element,
    probe: () => JSX.Element = LocationProbes,
    history: RouterHistory = browserHistory(),
  ): ReturnType<typeof render> {
    return renderWithHistory(history, renderShell, probe);
  };

const showcaseAppModule = {
  renderShowcaseBrowserRoute,
  renderShowcaseRoute,
};

export default showcaseAppModule;
