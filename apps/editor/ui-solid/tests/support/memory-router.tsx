/* oxlint-disable eslint/max-lines-per-function -- Test router mirrors React Router's MemoryRouter entry point. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import type { JSX } from "@solidjs/web";

interface MemoryRouterProperties {
  readonly children?: ReadonlyContent;
  readonly initialEntries?: readonly string[];
}

const MemoryRouter = function MemoryRouter(
  properties: Readonly<MemoryRouterProperties>,
): JSX.Element {
  const Page = function Page(): JSX.Element {
      const content = <>{properties.children}</>;
      return content;
    },
    entry = properties.initialEntries?.[0] ?? "/",
    Router = createRouter({
      history: memoryHistory(entry),
      routes: defineRoutes([{ component: Page, path: "*" }]),
      scrollRestoration: false,
    });
  return (
    <Router>
      {(routeProperties: Readonly<{ readonly children?: ReadonlyContent }>) => {
        const content = <>{routeProperties.children}</>;
        return content;
      }}
    </Router>
  );
};

export default MemoryRouter;
