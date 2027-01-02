// Pure aggregation, budget and baseline helpers for the browser benchmark.
//
// Keeping this module free of Node and browser globals lets the unit suite
// Verify percentile, violation and delta rules without starting Chromium.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/** @typedef {{ readonly max?: number, readonly min?: number }} MetricBudget */
/** @typedef {Readonly<Record<string, Readonly<Record<string, MetricBudget>>>>} BudgetMap */
/** @typedef {Readonly<Record<string, number>>} MetricRecord */
/** @typedef {Readonly<Record<string, MetricRecord>>} ResultMap */
/** @typedef {{ readonly actual: number | undefined, readonly fixture: string, readonly kind: "max" | "min" | "missing", readonly limit: number | undefined, readonly metric: string }} BudgetViolation */
/** @typedef {{ readonly count: number, readonly maxMs: number, readonly p95Ms: number, readonly totalMs: number }} DurationSummary */
/** @typedef {{ readonly absolute: number | undefined, readonly percent: number | undefined }} MetricDelta */
/** @typedef {"lower" | "higher"} MetricDirection */
/** @typedef {"loss" | "tie" | "win"} ComparisonOutcome */

const ROUND_BASE = 10,
  PERCENT_SCALE = 100,
  P95 = 0.95,
  MEDIAN_DIVISOR = 2;

/**
@param {number} value
@param {number} digits
@returns {number}
*/
const roundTo = function roundTo(value, digits) {
  const scale = ROUND_BASE ** digits;
  return Math.round(value * scale) / scale;
};

/**
@param {readonly number[]} values
@returns {number}
*/
const sumNumbers = function sumNumbers(values) {
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total;
};

/**
@param {readonly number[]} values
@param {number} quantile
@returns {number}
*/
const percentile = function percentile(values, quantile) {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].toSorted((left, right) => left - right),
    rank = Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil(quantile * sorted.length) - 1),
    );
  return sorted[rank];
};

/**
@param {readonly number[]} values
@returns {DurationSummary}
*/
const describeDurations = function describeDurations(values) {
  return {
    count: values.length,
    maxMs: roundTo(Math.max(0, ...values), 2),
    p95Ms: roundTo(percentile(values, P95), 2),
    totalMs: roundTo(sumNumbers(values), 2),
  };
};

/**
@param {number} current
@param {number} [baseline]
@returns {MetricDelta}
*/
const computeDelta = function computeDelta(current, baseline) {
  if (baseline === undefined) {
    return { absolute: undefined, percent: undefined };
  }
  const absolute = roundTo(current - baseline, 2);
  if (baseline === 0) {
    return { absolute, percent: undefined };
  }
  return {
    absolute,
    percent: roundTo((absolute / baseline) * PERCENT_SCALE, 1),
  };
};

/**
@param {BudgetViolation} violation
@returns {string}
*/
const formatViolation = function formatViolation(violation) {
  const prefix = `fixture ${violation.fixture}: ${violation.metric}`;
  if (violation.kind === "missing") {
    return `${prefix} is missing`;
  }
  if (violation.kind === "max") {
    return `${prefix} ${violation.actual} exceeds max ${violation.limit}`;
  }
  return `${prefix} ${violation.actual} is below min ${violation.limit}`;
};

/**
@param {readonly number[]} values
@returns {number}
*/
const median = function median(values) {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].toSorted((left, right) => left - right),
    middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }
  return (sorted[middle - 1] + sorted[middle]) / MEDIAN_DIVISOR;
};

/**
@param {number} reactValue
@param {number} solidValue
@param {{ readonly direction: MetricDirection, readonly tolerance: number }} policy
@returns {ComparisonOutcome}
*/
const metricOutcome = function metricOutcome(reactValue, solidValue, policy) {
  const toleranceBand = Math.abs(reactValue) * policy.tolerance;
  let first = solidValue,
    second = reactValue;
  if (policy.direction !== "higher") {
    first = reactValue;
    second = solidValue;
  }
  if (first > second + toleranceBand) {
    return "win";
  }
  if (first < second - toleranceBand) {
    return "loss";
  }
  return "tie";
};

/**
@param {MetricRecord} metrics
@param {{ readonly budget: MetricBudget, readonly fixture: string, readonly metric: string }} target
@returns {BudgetViolation | undefined}
*/
const checkMetric = function checkMetric(metrics, target) {
  const { budget, fixture, metric } = target,
    actual = metrics[metric];
  if (typeof actual !== "number") {
    return {
      actual: undefined,
      fixture,
      kind: "missing",
      limit: undefined,
      metric,
    };
  }
  if (budget.max !== undefined && actual > budget.max) {
    return { actual, fixture, kind: "max", limit: budget.max, metric };
  }
  if (budget.min !== undefined && actual < budget.min) {
    return { actual, fixture, kind: "min", limit: budget.min, metric };
  }
  return void 0;
};

/**
@param {ResultMap} results
@param {BudgetMap} budgets
@returns {readonly BudgetViolation[]}
*/
const evaluateBudgets = function evaluateBudgets(results, budgets) {
  /** @type {BudgetViolation[]} */
  const violations = [];
  const presentFixtures = Object.entries(budgets).filter(([fixture]) =>
    Object.hasOwn(results, fixture),
  );
  for (const [fixture, metricBudgets] of presentFixtures) {
    const metrics = results[fixture];
    for (const [metric, budget] of Object.entries(metricBudgets)) {
      const violation = checkMetric(metrics, { budget, fixture, metric });
      if (violation !== undefined) {
        violations.push(violation);
      }
    }
  }
  return violations;
};

/**
@param {readonly MetricRecord[]} runs
@returns {Record<string, { readonly max: number, readonly median: number, readonly min: number }>}
*/
const summarizeMetrics = function summarizeMetrics(runs) {
  /** @type {Record<string, { readonly max: number, readonly median: number, readonly min: number }>} */
  const summary = {};
  const first = runs.at(0);
  if (first === undefined) {
    return summary;
  }
  for (const name of Object.keys(first)) {
    const values = runs.map((run) => run[name]);
    summary[name] = {
      max: roundTo(Math.max(...values), 2),
      median: roundTo(median(values), 2),
      min: roundTo(Math.min(...values), 2),
    };
  }
  return summary;
};

const metricsModule = {
  computeDelta,
  describeDurations,
  evaluateBudgets,
  formatViolation,
  median,
  metricOutcome,
  percentile,
  roundTo,
  sumNumbers,
  summarizeMetrics,
};

export default metricsModule;
