import {
  type ComponentType,
  type LazyExoticComponent,
  Suspense,
  lazy,
} from "react";
import { useLocation } from "react-router-dom";

interface ShowcasePerformanceBoundaryProperties {
  readonly children: LockedReactNode;
}

// `import.meta.env.DEV` is folded to `false` by the production build, which
// Lets the bundler drop this branch and the lazily imported chunk with it.
const createShowcasePerformanceOverlay =
    function createShowcasePerformanceOverlay():
      | LazyExoticComponent<
          ComponentType<ShowcasePerformanceBoundaryProperties>
        >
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
  ShowcasePerformanceBoundary = function ShowcasePerformanceBoundary({
    children,
  }: ShowcasePerformanceBoundaryProperties): LockedReactNode {
    const { search } = useLocation();

    if (!ShowcasePerformanceOverlay || !isPerformanceReadoutRequested(search)) {
      return children;
    }

    return (
      <Suspense fallback={children}>
        <ShowcasePerformanceOverlay>{children}</ShowcasePerformanceOverlay>
      </Suspense>
    );
  };

export default ShowcasePerformanceBoundary;
