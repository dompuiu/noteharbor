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

interface ShowcasePerformanceBoundaryProperties {
  readonly children?: ReadonlyContent;
}

interface ShowcasePerformanceFrameProperties extends ShowcasePerformanceBoundaryProperties {
  readonly overlay: Component<ShowcasePerformanceBoundaryProperties>;
}

// `import.meta.env.DEV` is folded to `false` by the production build, which
// Lets the bundler drop this branch and the lazily imported chunk with it.
const createShowcasePerformanceOverlay =
    function createShowcasePerformanceOverlay():
      | Component<ShowcasePerformanceBoundaryProperties>
      | undefined {
      if (!import.meta.env.DEV) {
        return undefined;
      }
      return lazy(async () => {
        const overlayNamespace = await import("./table-performance-overlay");
        return { default: overlayNamespace.default.ShowcasePerformanceOverlay };
      });
    },
  ShowcasePerformanceOverlay = createShowcasePerformanceOverlay(),
  isPerformanceReadoutRequested = function isPerformanceReadoutRequested(
    search: string,
  ): boolean {
    const parameters = new URLSearchParams(search);
    return parameters.has("perf");
  },
  ShowcasePerformanceFrame = function ShowcasePerformanceFrame(
    properties: ShowcasePerformanceFrameProperties,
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
  renderShowcasePerformanceFrame = function renderShowcasePerformanceFrame(
    overlay: Component<ShowcasePerformanceBoundaryProperties>,
    properties: ShowcasePerformanceBoundaryProperties,
  ): JSX.Element {
    return (
      <ShowcasePerformanceFrame overlay={overlay}>
        {properties.children}
      </ShowcasePerformanceFrame>
    );
  },
  ShowcasePerformanceBoundary = function ShowcasePerformanceBoundary(
    properties: ShowcasePerformanceBoundaryProperties,
  ): JSX.Element {
    return (
      <Show
        fallback={<>{properties.children}</>}
        keyed
        when={ShowcasePerformanceOverlay}
      >
        {(overlay) => renderShowcasePerformanceFrame(overlay, properties)}
      </Show>
    );
  };

export default ShowcasePerformanceBoundary;
