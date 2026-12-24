import type { CSSProperties, JSX } from "react";
import type TablePerformanceOverlayTypes from "./table-performance-overlay-types";

type PerformanceMetricProperties =
  TablePerformanceOverlayTypes["PerformanceMetricProperties"];
type PerformanceMetricContextProperties =
  TablePerformanceOverlayTypes["PerformanceMetricContextProperties"];

const PERF_PANEL_STYLE: CSSProperties = {
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    borderRadius: 6,
    bottom: 12,
    color: "#e2e8f0",
    display: "flex",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 12,
    gap: 10,
    lineHeight: 1.4,
    padding: "6px 10px",
    pointerEvents: "none",
    position: "fixed",
    right: 12,
    zIndex: 1000,
  },
  LABEL_STYLE: CSSProperties = { color: "#94a3b8" },
  VALUE_STYLE: CSSProperties = { fontVariantNumeric: "tabular-nums" },
  PerformanceMetric = function PerformanceMetric(
    properties: PerformanceMetricProperties,
  ): JSX.Element {
    return (
      <span
        className={properties.elementClass}
        ref={(element: LockedHTMLSpanElement | null): void => {
          Reflect.set(properties.reference, "current", element);
        }}
        style={VALUE_STYLE}
      >
        {properties.value}
      </span>
    );
  },
  PerformanceDurationMetric = function PerformanceDurationMetric({
    context,
  }: PerformanceMetricContextProperties): JSX.Element {
    return (
      <PerformanceMetric
        elementClass="table-perf-overlay-duration"
        reference={context.durationReference}
        value="-"
      />
    );
  },
  PerformanceRowsMetric = function PerformanceRowsMetric({
    context,
  }: PerformanceMetricContextProperties): JSX.Element {
    return (
      <PerformanceMetric
        elementClass="table-perf-overlay-rows"
        reference={context.rowsReference}
        value="- rows"
      />
    );
  },
  PerformanceOverlayPanel = function PerformanceOverlayPanel({
    context,
  }: PerformanceMetricContextProperties): JSX.Element {
    return (
      <aside
        aria-label="Table performance"
        className="table-perf-overlay"
        role="status"
        style={PERF_PANEL_STYLE}
      >
        <span style={LABEL_STYLE}>commit</span>
        <PerformanceDurationMetric context={context} />
        <span style={LABEL_STYLE}>rendered</span>
        <PerformanceRowsMetric context={context} />
      </aside>
    );
  },
  tablePerformanceOverlayPanelModule = {
    PerformanceOverlayPanel,
  };

export default tablePerformanceOverlayPanelModule;
