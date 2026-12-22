import { type ReactNode, Suspense, lazy } from "react";
import { useLocation } from "react-router-dom";

// `import.meta.env.DEV` is folded to `false` by the production build, which
// Lets the bundler drop this branch and the lazily imported chunk with it.
// The readout therefore cannot ship in a production bundle even by accident.
let TablePerformanceOverlay;
if (import.meta.env.DEV) {
  TablePerformanceOverlay = lazy(async () => {
    const overlayNamespace = await import("./table-performance-overlay");
    return { default: overlayNamespace.default.TablePerformanceOverlay };
  });
} else {
  TablePerformanceOverlay = undefined;
}

// The Table screen is wrapped only when the developer asks for the readout
// With `?perf`; otherwise this component hands the table straight through, so
// There is no Profiler subtree and the overlay module is never imported.
const TablePerformanceBoundary = function TablePerformanceBoundary({
    children,
  }: TablePerformanceBoundaryProperties) {
    const { search } = useLocation();

    if (!TablePerformanceOverlay || !isPerformanceReadoutRequested(search)) {
      return children;
    }

    return (
      <Suspense fallback={children}>
        <TablePerformanceOverlay>{children}</TablePerformanceOverlay>
      </Suspense>
    );
  },
  isPerformanceReadoutRequested = function isPerformanceReadoutRequested(
    search: string,
  ): boolean {
    const parameters = new URLSearchParams(search);
    return parameters.has("perf");
  };

interface TablePerformanceBoundaryProperties {
  children: ReactNode;
}

export default TablePerformanceBoundary;
