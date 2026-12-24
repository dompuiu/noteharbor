// Metric aggregation and budget tests for the real-browser benchmark.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */
import { describe, expect, test } from "vitest";
import budgetsModule from "../performance/budgets.js";
import metricsModule from "../performance/metrics.js";
import performanceSupport from "./performance-support.js";

const { LARGE_FIXTURE, SMALL_FIXTURE } = performanceSupport,
  { BUDGETS } = budgetsModule,
  {
    computeDelta,
    describeDurations,
    evaluateBudgets,
    formatViolation,
    percentile,
    roundTo,
  } = metricsModule,
  DURATION_TEN = 10,
  DURATION_TWENTY = 20,
  DURATION_THIRTY = 30,
  DURATION_FORTY = 40,
  DURATION_FIFTY = 50,
  DURATION_VALUES = [
    DURATION_TEN,
    DURATION_TWENTY,
    DURATION_THIRTY,
    DURATION_FORTY,
    DURATION_FIFTY,
  ],
  DURATION_TOTAL = 150,
  DURATION_COUNT = 5,
  DURATION_MAX = 50,
  P95 = 0.95,
  ROUND_DIGITS = 3,
  ROUNDED_INPUT = 21.5468,
  ROUNDED_TWO = 21.55,
  ROUNDED_RATE = 0.3333,
  ROUNDED_THREE = 0.333,
  CURRENT_HIGH = 120,
  CURRENT_LOW = 50,
  BASELINE = 100,
  DELTA_HIGH = 20,
  DELTA_LOW = -50,
  SINGLE_CURRENT = 10,
  MAX_LATENCY = 100,
  BUDGET_ROW_LIMIT = 30,
  BUDGET_ROW_FLOOR = 10,
  OVER_LIMIT_LATENCY = 120,
  OVER_LIMIT_FPS = 4,
  VIOLATION_COUNT = 3,
  MIN_FPS = 10,
  BUDGET_METRIC_FLOOR = 30;

/** @returns {import("../performance/metrics.js").ResultMap} */
const invalidResults = function invalidResults() {
  return {
    [String(SMALL_FIXTURE)]: {
      latency: OVER_LIMIT_LATENCY,
      rows: BUDGET_ROW_LIMIT,
      speed: OVER_LIMIT_FPS,
    },
  };
};

/** @returns {import("../performance/metrics.js").BudgetMap} */
const invalidBudgets = function invalidBudgets() {
  return {
    [String(SMALL_FIXTURE)]: {
      latency: { max: MAX_LATENCY },
      missingMetric: { max: 1 },
      rows: { max: BUDGET_ROW_LIMIT },
      speed: { min: MIN_FPS },
    },
  };
};

/** @returns {import("../performance/metrics.js").BudgetViolation} */
const expectedMaxViolation = function expectedMaxViolation() {
  return {
    actual: OVER_LIMIT_LATENCY,
    fixture: String(SMALL_FIXTURE),
    kind: "max",
    limit: MAX_LATENCY,
    metric: "latency",
  };
};

/** @returns {import("../performance/metrics.js").BudgetViolation} */
const expectedMissingViolation = function expectedMissingViolation() {
  return {
    actual: undefined,
    fixture: String(SMALL_FIXTURE),
    kind: "missing",
    limit: undefined,
    metric: "missingMetric",
  };
};

/** @returns {import("../performance/metrics.js").BudgetViolation} */
const expectedMinViolation = function expectedMinViolation() {
  return {
    actual: OVER_LIMIT_FPS,
    fixture: String(SMALL_FIXTURE),
    kind: "min",
    limit: MIN_FPS,
    metric: "speed",
  };
};

/** @returns {readonly import("../performance/metrics.js").BudgetViolation[]} */
const expectedViolations = function expectedViolations() {
  return [
    expectedMaxViolation(),
    expectedMissingViolation(),
    expectedMinViolation(),
  ];
};

/** @returns {void} */
const expectRoundAndDeltaValues = function expectRoundAndDeltaValues() {
  const deltas = [
    roundTo(ROUNDED_INPUT, 2),
    roundTo(ROUNDED_RATE, ROUND_DIGITS),
    computeDelta(CURRENT_HIGH, BASELINE),
    computeDelta(CURRENT_LOW, BASELINE),
    computeDelta(SINGLE_CURRENT),
    computeDelta(DURATION_MAX, 0),
  ];

  expect(deltas).toStrictEqual([
    ROUNDED_TWO,
    ROUNDED_THREE,
    { absolute: DELTA_HIGH, percent: DELTA_HIGH },
    { absolute: DELTA_LOW, percent: DELTA_LOW },
    { absolute: undefined, percent: undefined },
    { absolute: DURATION_MAX, percent: undefined },
  ]);
};

describe("performance metric percentile", () => {
  test("percentile uses the nearest rank and describes durations", () => {
    expect.hasAssertions();

    expect(percentile(DURATION_VALUES, P95)).toBe(DURATION_MAX);
    expect(percentile(DURATION_VALUES, 0)).toBe(DURATION_VALUES[0]);
    expect(percentile([], P95)).toBe(0);
    expect(describeDurations(DURATION_VALUES)).toStrictEqual({
      count: DURATION_COUNT,
      maxMs: DURATION_MAX,
      p95Ms: DURATION_MAX,
      totalMs: DURATION_TOTAL,
    });
  });
});

describe("performance metric rounding", () => {
  test("rounding and deltas keep the requested precision", () => {
    expect.hasAssertions();

    expectRoundAndDeltaValues();
  });
});

describe("performance budget violations", () => {
  test("max, min and missing metric violations are all reported", () => {
    expect.hasAssertions();

    const violations = evaluateBudgets(invalidResults(), invalidBudgets()),
      messages = violations.map((violation) => formatViolation(violation));

    expect(violations).toHaveLength(VIOLATION_COUNT);
    expect(violations).toStrictEqual(expectedViolations());
    expect(messages[0]).toContain("latency");
    expect(messages[1]).toContain("missingMetric");
    expect(messages[2]).toContain("speed");
  });
});

describe("performance budget passing results", () => {
  test("passing results have no violations", () => {
    expect.hasAssertions();

    const results = { [String(SMALL_FIXTURE)]: { rows: BUDGET_ROW_LIMIT } },
      budgets = {
        [String(SMALL_FIXTURE)]: {
          rows: { max: BUDGET_ROW_LIMIT, min: BUDGET_ROW_FLOOR },
        },
      };

    expect(evaluateBudgets(results, budgets)).toStrictEqual([]);
  });
});

describe("performance budget fixture sizes", () => {
  test("both fixture sizes define budgets", () => {
    expect.hasAssertions();

    const smallBudgets = BUDGETS[String(SMALL_FIXTURE)],
      largeBudgets = BUDGETS[String(LARGE_FIXTURE)];

    expect(Object.keys(BUDGETS)).toStrictEqual([
      String(SMALL_FIXTURE),
      String(LARGE_FIXTURE),
    ]);
    expect(Object.keys(smallBudgets).length).toBeGreaterThan(
      BUDGET_METRIC_FLOOR,
    );
    expect(Object.keys(largeBudgets)).toHaveLength(
      Object.keys(smallBudgets).length,
    );
  });
});
