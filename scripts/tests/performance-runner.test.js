// Runner argument, baseline and fixture writer tests for the benchmark.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */
/* oxlint-disable eslint/max-lines-per-function -- Scenario tests keep setup and assertions together. */

import { describe, expect, test } from "vitest";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import fixturesModule from "../performance/fixtures.js";
import nodePath from "node:path";
import performanceSupport from "./performance-support.js";
import runnerModule from "../performance/runner.js";
import { tmpdir } from "node:os";

const {
    IMAGE_FILE_TOTAL,
    IMAGE_NOTE_COUNT,
    LARGE_FIXTURE,
    REPO_ROOT,
    ROWS_FIRST,
    ROWS_SECOND,
    ROWS_UPDATED,
    SMALL_FIXTURE,
    TEMP_PREFIX,
    THROTTLE_ENV,
    restoreEnvironment,
  } = performanceSupport,
  { writeImages } = fixturesModule,
  { mergeBaselineFixtures, parseArguments } = runnerModule,
  { join } = nodePath;

/**
@param {import("../performance/runner-types.js").ParsedOptions} parsed
@returns {void}
*/
const expectParsedOptions = function expectParsedOptions(parsed) {
  expect(parsed).toMatchObject({
    baselinePath: join(REPO_ROOT, "docs", "performance-baseline.json"),
    shouldSkipBuild: true,
    sizes: [SMALL_FIXTURE],
  });
};

/** @returns {void} */
const expectMissingOptionErrors = function expectMissingOptionErrors() {
  expect(() => parseArguments(["--baseline"], REPO_ROOT)).toThrow(
    "missing value for --baseline",
  );
  expect(() => parseArguments(["--sizes", "--skip-build"], REPO_ROOT)).toThrow(
    "missing value for --sizes",
  );
  expect(() => parseArguments(["--baseline", ""], REPO_ROOT)).toThrow(
    "missing value for --baseline",
  );
};

/**
@param {string} value
@returns {void}
*/
const expectInvalidThrottle = function expectInvalidThrottle(value) {
  const previous = process.env[THROTTLE_ENV];
  process.env[THROTTLE_ENV] = value;
  try {
    expect(() => parseArguments([], REPO_ROOT)).toThrow(
      "invalid throttle rate",
    );
  } finally {
    restoreEnvironment(THROTTLE_ENV, previous);
  }
};

/**
@param {string} value
@param {number} expected
@returns {void}
*/
const expectThrottleRate = function expectThrottleRate(value, expected) {
  const previous = process.env[THROTTLE_ENV];
  process.env[THROTTLE_ENV] = value;
  try {
    expect(parseArguments([], REPO_ROOT).throttleRate).toBe(expected);
  } finally {
    restoreEnvironment(THROTTLE_ENV, previous);
  }
};

/**
@param {string} directory
@returns {void}
*/
const expectWrittenImages = function expectWrittenImages(directory) {
  const fileCount = writeImages(directory, IMAGE_NOTE_COUNT),
    noteDirectories = readdirSync(directory).toSorted((left, right) =>
      left.localeCompare(right),
    ),
    first = join(directory, "1", "front-thumbnail.png");

  expect(fileCount).toBe(IMAGE_FILE_TOTAL);
  expect(noteDirectories).toStrictEqual(["1", "2", "3"]);
  expect(statSync(first).size).toBeGreaterThan(0);
};

describe("performance runner argument parsing", () => {
  test("skips pnpm separator and rejects missing option values", () => {
    expect.hasAssertions();

    const parsed = parseArguments(
      ["--", "--sizes", String(SMALL_FIXTURE), "--skip-build"],
      REPO_ROOT,
    );

    expectParsedOptions(parsed);
    expectMissingOptionErrors();
  });

  test("selects the Solid baseline path for a Solid dev run", () => {
    expect.hasAssertions();

    const parsed = parseArguments(
        ["--ui", "solid", "--mode", "dev"],
        REPO_ROOT,
      ),
      custom = parseArguments(
        ["--ui", "solid", "--baseline", "custom.json"],
        REPO_ROOT,
      );

    expect(parsed.baselinePath).toBe(
      join(REPO_ROOT, "docs", "performance-baseline-solid.json"),
    );
    expect(custom.baselinePath).toBe(join(REPO_ROOT, "custom.json"));
  });
});

describe("performance runner throttle option", () => {
  test("validates the throttle environment value", () => {
    expect.hasAssertions();

    expectInvalidThrottle("0");
    expectThrottleRate("6", Number("6"));
  });
});

/** @returns {void} */
const expectMergedBaseline = function expectMergedBaseline() {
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
};

describe("performance runner baseline merge", () => {
  test("merges measured fixtures into the existing baseline", () => {
    expect.hasAssertions();

    expectMergedBaseline();
  });
});

describe("performance fixture images", () => {
  test("writeImages writes front thumbnail and full files for each note", () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
    try {
      expectWrittenImages(directory);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});
