/* oxlint-disable eslint/max-lines-per-function -- Router test harness builds the router and renders content inline. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/testing-library";

const renderInRouter = function renderInRouter(
  content: () => JSX.Element,
): ReturnType<typeof render> {
  const Page = function Page(): JSX.Element {
      return content();
    },
    routes = defineRoutes([{ component: Page, path: "*" }]),
    Router = createRouter({
      history: memoryHistory("/"),
      routes,
      scrollRestoration: false,
    });
  return render(() => {
    const result = (
      <Router>
        {(properties: Readonly<{ children?: ReadonlyContent }>) => {
          const result = <>{properties.children}</>;
          return result;
        }}
      </Router>
    );
    return result;
  });
};

export default renderInRouter;
