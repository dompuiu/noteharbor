import type { JSX } from "@solidjs/web";

const FakeShowcasePerformanceOverlay = function FakeShowcasePerformanceOverlay(
  properties: Readonly<{ readonly children?: ReadonlyContent }>,
): JSX.Element {
  return <div data-testid="showcase-perf-overlay">{properties.children}</div>;
};

export default FakeShowcasePerformanceOverlay;
