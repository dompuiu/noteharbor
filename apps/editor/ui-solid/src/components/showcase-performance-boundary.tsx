import { type Component, Loading, Show, createMemo, lazy } from "solid-js";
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
    const Overlay = properties.overlay,
      location = useLocation(),
      requested = createMemo(() =>
        isPerformanceReadoutRequested(location.search),
      );
    return (
      <Show when={requested()} fallback={<>{properties.children}</>}>
        <Loading fallback={<>{properties.children}</>}>
          <Overlay>{properties.children}</Overlay>
        </Loading>
      </Show>
    );
  },
  ShowcasePerformanceBoundary = function ShowcasePerformanceBoundary(
    properties: ShowcasePerformanceBoundaryProperties,
  ): JSX.Element {
    const Overlay = ShowcasePerformanceOverlay;

    if (!Overlay) {
      return <>{properties.children}</>;
    }

    return (
      <ShowcasePerformanceFrame overlay={Overlay}>
        {properties.children}
      </ShowcasePerformanceFrame>
    );
  };

export default ShowcasePerformanceBoundary;
