import type { JSX } from "@solidjs/web";

const FakeTablePerformanceOverlay = function FakeTablePerformanceOverlay(
  properties: Readonly<{ readonly children?: ReadonlyContent }>,
): JSX.Element {
  return <div data-testid="table-perf-overlay">{properties.children}</div>;
};

export default FakeTablePerformanceOverlay;
