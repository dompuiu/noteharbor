// Verify the pure pieces of the real-browser benchmark without starting a
// Browser: deterministic fixture plans, metric aggregation, budget evaluation,
// And the tiny image writer.

/* eslint-disable eslint/one-var -- Test constants and the environment helper stay separate for readability. */
import { describe, expect, test } from "vitest";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import budgetsModule from "../performance/budgets.js";
import fixturesModule from "../performance/fixtures.js";
import metricsModule from "../performance/metrics.js";
import nodePath from "node:path";
import planModule from "../performance/plan.js";
import runnerModule from "../performance/runner.js";
import { tmpdir } from "node:os";

const { BUDGETS } = budgetsModule,
  { writeImages } = fixturesModule,
  {
    computeDelta,
    describeDurations,
    evaluateBudgets,
    formatViolation,
    percentile,
    roundTo,
  } = metricsModule,
  { FIXTURE_SIZES, createFixturePlan } = planModule,
  { mergeBaselineFixtures, parseArguments } = runnerModule,
  { join } = nodePath,
  SMALL_FIXTURE = 5000,
  SMALL_PRIMARY = 4000,
  SMALL_COLLECTIONS = 12,
  LARGE_FIXTURE = 20_000,
  LARGE_PRIMARY = 16_000,
  LARGE_COLLECTIONS = 24,
  LAST_LARGE_INDEX = 23,
  LAST_SMALL_INDEX = 11,
  SHOWCASE_CARDS = 500,
  IMAGE_NOTE_COUNT = 3,
  IMAGE_FILE_TOTAL = 6,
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
  ROUND_DIGITS = 3,
  DURATION_COUNT = 5,
  DURATION_MAX = 50,
  P95 = 0.95,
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
  BUDGET_METRIC_FLOOR = 30,
  TEMP_PREFIX = "noteharbor-perf-",
  FILTER_QUERY = "Denom 0001",
  THROTTLE_ENV = "NOTE_HARBOR_BENCH_THROTTLE",
  REPO_ROOT = "/repo",
  ROWS_FIRST = 1,
  ROWS_SECOND = 2,
  ROWS_UPDATED = 3;

/**
@param {string} name
@param {string | undefined} value
@returns {void}
*/
const restoreEnvironment = function restoreEnvironment(name, value) {
  if (value === undefined) {
    Reflect.deleteProperty(process.env, name);
    return;
  }
  process.env[name] = value;
};

describe("performance fixture plan", () => {
  test("5000 notes split into a primary list plus many collections", () => {
    expect.hasAssertions();

    const plan = createFixturePlan(SMALL_FIXTURE),
      total = plan.collections.reduce(
        (sum, collection) => sum + collection.noteCount,
        0,
      );

    expect(plan).toMatchObject({
      primaryNoteCount: SMALL_PRIMARY,
      showcaseCards: SHOWCASE_CARDS,
      size: SMALL_FIXTURE,
      totalNotes: SMALL_FIXTURE,
    });
    expect(plan.collections).toHaveLength(SMALL_COLLECTIONS);
    expect(plan.collections[0]).toMatchObject({
      noteCount: SMALL_PRIMARY,
    });
    expect(total).toBe(SMALL_FIXTURE);
    expect(
      plan.collections.every((collection) => collection.noteCount > 0),
    ).toBe(true);
  });

  test("20000 notes scale to a larger primary list and collection set", () => {
    expect.hasAssertions();

    const plan = createFixturePlan(LARGE_FIXTURE);

    expect(plan).toMatchObject({
      primaryNoteCount: LARGE_PRIMARY,
      size: LARGE_FIXTURE,
      totalNotes: LARGE_FIXTURE,
    });
    expect(plan.collections).toHaveLength(LARGE_COLLECTIONS);
    expect(plan.collections[0]).toMatchObject({ noteCount: LARGE_PRIMARY });
    expect(plan.collections[LAST_LARGE_INDEX].startNoteId).toBeLessThanOrEqual(
      LARGE_FIXTURE,
    );
  });

  test("collection note ids are contiguous and plan output is deterministic", () => {
    expect.hasAssertions();

    const first = createFixturePlan(SMALL_FIXTURE),
      second = createFixturePlan(SMALL_FIXTURE);

    expect(first).toStrictEqual(second);
    expect(first.filterQuery).toBe(FILTER_QUERY);
    expect(first.collections[1].startNoteId).toBe(
      first.collections[0].startNoteId + first.collections[0].noteCount,
    );
    expect(first.collections[LAST_SMALL_INDEX].startNoteId).toBeLessThan(
      SMALL_FIXTURE,
    );
  });

  test("supported sizes are numeric and ordered", () => {
    expect.hasAssertions();

    expect(FIXTURE_SIZES).toStrictEqual([SMALL_FIXTURE, LARGE_FIXTURE]);
  });
});

describe("performance metric aggregation", () => {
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

  test("rounding and deltas keep the requested precision", () => {
    expect.hasAssertions();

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
  });
});

describe("performance budgets", () => {
  test("max, min and missing metric violations are all reported", () => {
    expect.hasAssertions();

    const results = {
        [String(SMALL_FIXTURE)]: {
          latency: OVER_LIMIT_LATENCY,
          rows: BUDGET_ROW_LIMIT,
          speed: OVER_LIMIT_FPS,
        },
      },
      violations = evaluateBudgets(results, {
        [String(SMALL_FIXTURE)]: {
          latency: { max: MAX_LATENCY },
          missingMetric: { max: 1 },
          rows: { max: BUDGET_ROW_LIMIT },
          speed: { min: MIN_FPS },
        },
      }),
      messages = violations.map((violation) => formatViolation(violation));

    expect(violations).toHaveLength(VIOLATION_COUNT);
    expect(violations).toStrictEqual([
      {
        actual: OVER_LIMIT_LATENCY,
        fixture: String(SMALL_FIXTURE),
        kind: "max",
        limit: MAX_LATENCY,
        metric: "latency",
      },
      {
        actual: undefined,
        fixture: String(SMALL_FIXTURE),
        kind: "missing",
        limit: undefined,
        metric: "missingMetric",
      },
      {
        actual: OVER_LIMIT_FPS,
        fixture: String(SMALL_FIXTURE),
        kind: "min",
        limit: MIN_FPS,
        metric: "speed",
      },
    ]);
    expect(messages[0]).toContain("latency");
    expect(messages[1]).toContain("missingMetric");
    expect(messages[2]).toContain("speed");
  });

  test("passing results have no violations", () => {
    expect.hasAssertions();

    expect(
      evaluateBudgets(
        { [String(SMALL_FIXTURE)]: { rows: BUDGET_ROW_LIMIT } },
        {
          [String(SMALL_FIXTURE)]: {
            rows: { max: BUDGET_ROW_LIMIT, min: BUDGET_ROW_FLOOR },
          },
        },
      ),
    ).toStrictEqual([]);
  });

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

describe("performance runner arguments", () => {
  test("skips pnpm separator and rejects missing option values", () => {
    expect.hasAssertions();

    const parsed = parseArguments(
      ["--", "--sizes", String(SMALL_FIXTURE), "--skip-build"],
      REPO_ROOT,
    );

    expect(parsed).toMatchObject({
      baselinePath: join(REPO_ROOT, "docs", "performance-baseline.json"),
      shouldSkipBuild: true,
      sizes: [SMALL_FIXTURE],
    });
    expect(() => parseArguments(["--baseline"], REPO_ROOT)).toThrow(
      "missing value for --baseline",
    );
    expect(() =>
      parseArguments(["--sizes", "--skip-build"], REPO_ROOT),
    ).toThrow("missing value for --sizes");
    expect(() => parseArguments(["--baseline", ""], REPO_ROOT)).toThrow(
      "missing value for --baseline",
    );
  });

  test("validates the throttle environment value", () => {
    expect.hasAssertions();

    const previous = process.env[THROTTLE_ENV];
    process.env[THROTTLE_ENV] = "0";
    try {
      expect(() => parseArguments([], REPO_ROOT)).toThrow(
        "invalid throttle rate",
      );

      process.env[THROTTLE_ENV] = "6";

      expect(parseArguments([], REPO_ROOT).throttleRate).toBe(Number("6"));
    } finally {
      restoreEnvironment(THROTTLE_ENV, previous);
    }
  });

  test("merges measured fixtures into the existing baseline", () => {
    expect.hasAssertions();

    const small = String(SMALL_FIXTURE),
      large = String(LARGE_FIXTURE),
      baseline = {
        fixtures: {
          [large]: { rows: ROWS_SECOND },
          [small]: { rows: ROWS_FIRST },
        },
      },
      merged = mergeBaselineFixtures(baseline, {
        [small]: { rows: ROWS_UPDATED },
      });

    expect(merged).toStrictEqual({
      [large]: { rows: ROWS_SECOND },
      [small]: { rows: ROWS_UPDATED },
    });
  });
});

describe("performance fixture images", () => {
  test("writeImages writes front thumbnail and full files for each note", () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
    try {
      const fileCount = writeImages(directory, IMAGE_NOTE_COUNT),
        noteDirectories = readdirSync(directory).toSorted((left, right) =>
          left.localeCompare(right),
        ),
        first = join(directory, "1", "front-thumbnail.png");

      expect(fileCount).toBe(IMAGE_FILE_TOTAL);
      expect(noteDirectories).toStrictEqual(["1", "2", "3"]);
      expect(statSync(first).size).toBeGreaterThan(0);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});
