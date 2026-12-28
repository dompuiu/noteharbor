import type { JSX } from "@solidjs/web";

interface PerformanceOverlayProperties {
  readonly children?: ReadonlyContent;
}

// Placeholder for the dev-only profiling overlay.
// Solid profiler readout ships with the table and showcase screens.
const ShowcasePerformanceOverlay = function ShowcasePerformanceOverlay(
    properties: PerformanceOverlayProperties,
  ): JSX.Element {
    return <>{properties.children}</>;
  },
  tablePerformanceOverlayModule = {
    ShowcasePerformanceOverlay,
  };

export default tablePerformanceOverlayModule;
