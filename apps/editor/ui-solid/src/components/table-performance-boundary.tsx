/* oxlint-disable eslint/capitalized-comments -- jscpd markers wrap the shared performance boundary frame. */
import {
  type Component,
  Loading,
  Show,
  createMemo,
  dynamicComponent,
  lazy,
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { useLocation } from "@solidjs/router";

interface TablePerformanceBoundaryProperties {
  readonly children?: ReadonlyContent;
}

interface TablePerformanceFrameProperties extends TablePerformanceBoundaryProperties {
  readonly overlay: Component<TablePerformanceBoundaryProperties>;
}

// `import.meta.env.DEV` is folded to `false` by the production build, which
// Lets the bundler drop this branch and the lazily imported chunk with it.
const createTablePerformanceOverlay = function createTablePerformanceOverlay():
    | Component<TablePerformanceBoundaryProperties>
    | undefined {
    if (!import.meta.env.DEV) {
      return undefined;
    }
    return lazy(async () => {
      const overlayNamespace = await import("./table-performance-overlay");
      return { default: overlayNamespace.default.TablePerformanceOverlay };
    });
  },
  TablePerformanceOverlay = createTablePerformanceOverlay(),
  /* jscpd:ignore-start */
  isPerformanceReadoutRequested = function isPerformanceReadoutRequested(
    search: string,
  ): boolean {
    const parameters = new URLSearchParams(search);
    return parameters.has("perf");
  },
  TablePerformanceFrame = function TablePerformanceFrame(
    properties: TablePerformanceFrameProperties,
  ): JSX.Element {
    const location = useLocation(),
      requested = createMemo(() =>
        isPerformanceReadoutRequested(location.search),
      ),
      Overlay = dynamicComponent(() => properties.overlay);
    return (
      <Show when={requested()} fallback={<>{properties.children}</>}>
        <Loading fallback={<>{properties.children}</>}>
          <Overlay>{properties.children}</Overlay>
        </Loading>
      </Show>
    );
  },
  /* jscpd:ignore-end */
  renderTablePerformanceFrame = function renderTablePerformanceFrame(
    overlay: Component<TablePerformanceBoundaryProperties>,
    properties: TablePerformanceBoundaryProperties,
  ): JSX.Element {
    return (
      <TablePerformanceFrame overlay={overlay}>
        {properties.children}
      </TablePerformanceFrame>
    );
  },
  TablePerformanceBoundary = function TablePerformanceBoundary(
    properties: TablePerformanceBoundaryProperties,
  ): JSX.Element {
    return (
      <Show
        fallback={<>{properties.children}</>}
        keyed
        when={TablePerformanceOverlay}
      >
        {(overlay) => renderTablePerformanceFrame(overlay, properties)}
      </Show>
    );
  };

export default TablePerformanceBoundary;
