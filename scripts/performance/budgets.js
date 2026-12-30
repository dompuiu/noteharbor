// Real-browser budgets for the synthetic fixtures.
//
// Thresholds sit above the checked-in baseline with room for noise on a busy
// Machine, while structural regressions still fail: a lost virtualizer, extra
// Row renders, unbounded image requests, a new long blocking commit, or a
// Heap that stops tracking the fixture. Every run prints its delta against
// `docs/performance-baseline.json` (React) or
// `docs/performance-baseline-solid.json` (Solid).

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/** @typedef {import("./metrics.js").BudgetMap} BudgetMap */
/** @typedef {import("./metrics.js").MetricBudget} MetricBudget */

const SHARED_LIMITS = /** @type {Readonly<Record<string, MetricBudget>>} */ ({
    cursorCommitMaxMs: { max: 80 },
    cursorMs: { max: 200 },
    dragCommitMaxMs: { max: 300 },
    dragReorderMs: { max: 3000 },
    filterCommitCount: { max: 25 },
    filterCommitMaxMs: { max: 50 },
    filterKeystrokeMaxMs: { max: 200 },
    filterKeystrokeP95Ms: { max: 150 },
    filterLongTaskCount: { max: 2 },
    hoverPreviewImageRequests: { max: 2 },
    hoverPreviewMs: { max: 500 },
    initialAttachedDomElements: { max: 5000 },
    initialImageRequests: { max: 30, min: 10 },
    initialLongTaskCount: { max: 30 },
    initialLongTaskMaxMs: { max: 900 },
    initialLongTaskTotalMs: { max: 4000 },
    initialReactCommitCount: { max: 30 },
    initialReactCommitMaxMs: { max: 1000 },
    initialReactCommitP95Ms: { max: 1000 },
    initialReactCommitRowsMax: { max: 30 },
    initialReactCommitTotalMs: { max: 2500 },
    initialRenderedRows: { max: 30, min: 10 },
    initialResourceTransferKb: { max: 20_000 },
    initialRetainedHeapMb: { max: 150 },
    lcpMs: { max: 6000 },
    longScrollAttachedDomElements: { max: 5000 },
    longScrollRetainedHeapMb: { max: 250 },
    scrollFps: { min: 6 },
    scrollFrameP95Ms: { max: 500 },
    scrollImageRequests: { max: 300 },
    selectionCommitMaxMs: { max: 120 },
    selectionMs: { max: 300 },
    showcaseAttachedDomElements: { max: 12_000, min: 500 },
    showcaseDragOverCommitCount: { max: 14 },
    showcaseDragOverCommitMaxMs: { max: 250 },
    showcaseDragOverRenderedCards: { max: 6 },
    showcaseImageRequests: { max: 120, min: 1 },
    showcaseLcpMs: { max: 4000 },
    showcaseLongTaskCount: { max: 30 },
    showcaseLongTaskMaxMs: { max: 3000 },
    showcaseLongTaskTotalMs: { max: 7000 },
    showcaseReadyMs: { max: 8000 },
    showcaseRenderedCards: { max: 60, min: 1 },
    showcaseResourceTransferKb: { max: 20_000 },
    showcaseRetainedHeapMb: { max: 160 },
    showcaseScrollFps: { min: 12 },
    showcaseScrollFrameP95Ms: { max: 250 },
    showcaseTtiMs: { max: 10_000 },
    slideshowCommitMaxMs: { max: 100 },
    slideshowStepImageRequestsMax: { max: 4 },
    slideshowStepMaxMs: { max: 250 },
    slideshowStepP95Ms: { max: 200 },
    tableReadyMs: { max: 6000 },
    ttiMs: { max: 7000 },
  }),
  LARGE_LIMITS = /** @type {Readonly<Record<string, MetricBudget>>} */ ({
    dragReorderMs: { max: 4000 },
    initialLongTaskCount: { max: 50 },
    initialLongTaskMaxMs: { max: 1400 },
    initialLongTaskTotalMs: { max: 7000 },
    initialReactCommitMaxMs: { max: 1500 },
    initialReactCommitP95Ms: { max: 1500 },
    initialReactCommitTotalMs: { max: 3000 },
    initialRetainedHeapMb: { max: 200 },
    lcpMs: { max: 10_000 },
    longScrollRetainedHeapMb: { max: 350 },
    scrollFps: { min: 5 },
    scrollFrameP95Ms: { max: 600 },
    showcaseLcpMs: { max: 5000 },
    showcaseReadyMs: { max: 10_000 },
    showcaseTtiMs: { max: 12_000 },
    tableReadyMs: { max: 10_000 },
    ttiMs: { max: 12_000 },
  }),
  SOLID_SHARED_LIMITS = /** @type {Readonly<Record<string, MetricBudget>>} */ ({
    initialLongTaskMaxMs: { max: 1200 },
    longScrollRetainedHeapMb: { max: 200 },
    scrollFps: { min: 3 },
    showcaseDragOverRenderedCards: { max: 60 },
    showcaseScrollFps: { min: 6 },
    showcaseScrollFrameP95Ms: { max: 500 },
    slideshowStepP95Ms: { max: 300 },
  }),
  SOLID_LARGE_LIMITS = /** @type {Readonly<Record<string, MetricBudget>>} */ ({
    initialLongTaskMaxMs: { max: 2000 },
    initialLongTaskTotalMs: { max: 9000 },
    initialReactCommitMaxMs: { max: 1600 },
    initialReactCommitP95Ms: { max: 1600 },
    initialReactCommitTotalMs: { max: 3000 },
    longScrollRetainedHeapMb: { max: 500 },
    scrollFps: { min: 2 },
    scrollFrameP95Ms: { max: 800 },
    scrollImageRequests: { max: 450 },
    showcaseScrollFps: { min: 5 },
    showcaseScrollFrameP95Ms: { max: 600 },
  }),
  BUDGETS = /** @type {BudgetMap} */ ({
    20_000: { ...SHARED_LIMITS, ...LARGE_LIMITS },
    5000: { ...SHARED_LIMITS },
  }),
  SOLID_BUDGETS = /** @type {BudgetMap} */ ({
    20_000: {
      ...SHARED_LIMITS,
      ...LARGE_LIMITS,
      ...SOLID_SHARED_LIMITS,
      ...SOLID_LARGE_LIMITS,
    },
    5000: { ...SHARED_LIMITS, ...SOLID_SHARED_LIMITS },
  }),
  COMPARISON_RUN_COUNT = 3,
  COMPARISON_TOLERANCE_RATIO = 0.05,
  DIAGNOSTIC_METRICS = new Set([
    "initialCdpNodes",
    "initialHarnessHeapMb",
    "showcaseCdpNodes",
    "showcaseHarnessHeapMb",
  ]),
  HIGHER_IS_BETTER_METRICS = new Set(["scrollFps", "showcaseScrollFps"]);

/**
@param {string} name
@returns {boolean}
*/
const isDiagnosticMetric = function isDiagnosticMetric(name) {
  return DIAGNOSTIC_METRICS.has(name);
};

/**
@param {string} name
@returns {import("./metrics.js").MetricDirection}
*/
const metricDirection = function metricDirection(name) {
  if (HIGHER_IS_BETTER_METRICS.has(name)) {
    return "higher";
  }
  return "lower";
};

const budgetsModule = {
  BUDGETS,
  COMPARISON_RUN_COUNT,
  COMPARISON_TOLERANCE_RATIO,
  SOLID_BUDGETS,
  isDiagnosticMetric,
  metricDirection,
};

export default budgetsModule;
