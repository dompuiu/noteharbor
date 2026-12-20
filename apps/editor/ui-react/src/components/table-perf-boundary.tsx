import { Suspense, lazy } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";

// `import.meta.env.DEV` is folded to `false` by the production build, which
// Lets the bundler drop this branch and the lazily imported chunk with it.
// The readout therefore cannot ship in a production bundle even by accident.
let TablePerfOverlay, perfReadoutRequested;
if (import.meta.env.DEV) {
  TablePerfOverlay = lazy(async () => {
    const overlayNamespace = await import("./table-perf-overlay");
    return { default: overlayNamespace.default.TablePerfOverlay };
  });
} else {
  TablePerfOverlay = undefined;
}

perfReadoutRequested = function perfReadoutRequested(search: string): boolean {
  return new URLSearchParams(search).has("perf");
};

// The Table screen is wrapped only when the developer asks for the readout
// With `?perf`; otherwise this component hands the table straight through, so
// There is no Profiler subtree and the overlay module is never imported.
const TablePerfBoundary = function TablePerfBoundary({
  children,
}: TablePerfBoundaryProps) {
  const { search } = useLocation();

  if (!TablePerfOverlay || !perfReadoutRequested(search)) {
    return children;
  }

  return (
    <Suspense fallback={children}>
      <TablePerfOverlay>{children}</TablePerfOverlay>
    </Suspense>
  );
};

interface TablePerfBoundaryProps {
  children: ReactNode;
}

export default TablePerfBoundary;
