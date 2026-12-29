// Comparison runner option, target, phase and delta tests.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */
/* oxlint-disable eslint/max-lines-per-function -- Scenario tests keep setup and assertions together. */
import { describe, expect, test } from "vitest";
import measurePhasesModule from "../performance/measure-phases.js";
import nodePath from "node:path";
import performanceSupport from "./performance-support.js";
import runnerComparisonModule from "../performance/runner-comparison.js";
import runnerOptionsModule from "../performance/runner-options.js";
import runnerTargetsModule from "../performance/runner-targets.js";

const { REPO_ROOT } = performanceSupport,
  { join } = nodePath,
  { capturePhase, failedPhases, mergePhaseMetrics } = measurePhasesModule,
  { buildComparison } = runnerComparisonModule,
  { parseArguments } = runnerOptionsModule,
  { isBaselineRun, selectedModes, selectedUis, uiDirectory } =
    runnerTargetsModule,
  REACT_LCP = 100,
  SOLID_LCP = 90,
  LCP_DELTA = -10,
  LCP_PERCENT = -10,
  REACT_FPS = 10,
  SOLID_FPS = 15,
  FPS_DELTA = 5,
  FPS_PERCENT = 50,
  ERROR_PHASE = "hover",
  ERROR_TEXT = "boom",
  PHASE_METRIC = 7;

/**
@param {readonly string[]} arguments_
@param {string} message
@returns {void}
*/
const expectParseError = function expectParseError(arguments_, message) {
  expect(() => parseArguments(arguments_, REPO_ROOT)).toThrow(message);
};

/**
@param {string} name
@returns {Readonly<Record<string, number>>}
*/
const phaseMetric = function phaseMetric(name) {
  return { [name]: PHASE_METRIC };
};

/** @returns {Promise<Readonly<Record<string, number>>>} */
const resolvedMetric = async function resolvedMetric() {
  await Promise.resolve();
  return phaseMetric("filterCommitCount");
};

/** @returns {Promise<Readonly<Record<string, number>>>} */
const emptyMetric = async function emptyMetric() {
  await Promise.resolve();
  return {};
};

/** @returns {Readonly<Record<string, number>>} */
const reactMetrics = function reactMetrics() {
  return { lcpMs: REACT_LCP, scrollFps: REACT_FPS };
};

/** @returns {Readonly<Record<string, number>>} */
const solidMetrics = function solidMetrics() {
  return { lcpMs: SOLID_LCP, scrollFps: SOLID_FPS };
};

/** @returns {import("../performance/runner-types.js").Comparison} */
const expectedComparison = function expectedComparison() {
  return {
    metrics: {
      lcpMs: {
        delta: { absolute: LCP_DELTA, percent: LCP_PERCENT },
        react: REACT_LCP,
        solid: SOLID_LCP,
      },
      scrollFps: {
        delta: { absolute: FPS_DELTA, percent: FPS_PERCENT },
        react: REACT_FPS,
        solid: SOLID_FPS,
      },
    },
    missing: { react: [], solid: [] },
  };
};

describe("performance runner comparison options", () => {
  test("defaults to the React dev baseline run", () => {
    expect.hasAssertions();

    const parsed = parseArguments([], REPO_ROOT);

    expect({ mode: parsed.mode, ui: parsed.ui }).toStrictEqual({
      mode: "dev",
      ui: "react",
    });
  });

  test("parses case-insensitive UI and mode choices", () => {
    expect.hasAssertions();

    const parsed = parseArguments(
      ["--ui", "Both", "--mode", "PROD"],
      REPO_ROOT,
    );

    expect({ mode: parsed.mode, ui: parsed.ui }).toStrictEqual({
      mode: "prod",
      ui: "both",
    });
  });

  test("rejects unknown and missing comparison values", () => {
    expect.hasAssertions();

    expectParseError(["--ui", "vue"], 'unknown UI "vue"');
    expectParseError(["--mode", "staging"], 'unknown mode "staging"');
    expectParseError(["--ui"], "missing value for --ui");
    expectParseError(["--mode", "--skip-build"], "missing value for --mode");
  });

  test("keeps --update-baseline on the React dev run", () => {
    expect.hasAssertions();

    expectParseError(
      ["--update-baseline", "--ui", "solid"],
      "--update-baseline requires the React dev baseline run",
    );
    expectParseError(
      ["--update-baseline", "--mode", "prod"],
      "--update-baseline requires the React dev baseline run",
    );
    const parsed = parseArguments(
      ["--update-baseline", "--ui", "react", "--mode", "dev"],
      REPO_ROOT,
    );

    expect(parsed.shouldUpdateBaseline).toBe(true);
  });
});

describe("performance runner targets", () => {
  test("expands both UI and mode choices", () => {
    expect.hasAssertions();

    expect(selectedUis("both")).toStrictEqual(["react", "solid"]);
    expect(selectedUis("solid")).toStrictEqual(["solid"]);
    expect(selectedModes("both")).toStrictEqual(["dev", "prod"]);
    expect(selectedModes("prod")).toStrictEqual(["prod"]);
  });

  test("resolves UI directories and detects the baseline run", () => {
    expect.hasAssertions();

    expect(uiDirectory(REPO_ROOT, "solid")).toBe(
      join(REPO_ROOT, "apps", "editor", "ui-solid"),
    );
    expect(isBaselineRun({ mode: "dev", ui: "react" })).toBe(true);
    expect(isBaselineRun({ mode: "prod", ui: "react" })).toBe(false);
    expect(isBaselineRun({ mode: "dev", ui: "solid" })).toBe(false);
  });
});

describe("measurement phase capture", () => {
  test("captures successful phase metrics", async () => {
    expect.hasAssertions();

    const result = await capturePhase("filter", resolvedMetric);

    expect(result).toStrictEqual({
      metrics: phaseMetric("filterCommitCount"),
      name: "filter",
    });
  });

  test("captures thrown errors and empty phase results", async () => {
    expect.hasAssertions();

    const failure = await capturePhase(ERROR_PHASE, () => {
        throw new Error(ERROR_TEXT);
      }),
      empty = await capturePhase("filter", emptyMetric);

    expect(failure).toStrictEqual({ error: ERROR_TEXT, name: ERROR_PHASE });
    expect(empty.error).toBe("phase produced no metrics");
  });

  test("marks failed phase names with the error message", () => {
    expect.hasAssertions();

    const failed = failedPhases([ERROR_PHASE], new Error(ERROR_TEXT));

    expect(failed).toStrictEqual([{ error: ERROR_TEXT, name: ERROR_PHASE }]);
  });

  test("merges successful phase metrics", () => {
    expect.hasAssertions();

    const merged = mergePhaseMetrics([
      { metrics: phaseMetric("first"), name: "one" },
      { error: ERROR_TEXT, name: "two" },
      { metrics: phaseMetric("second"), name: "three" },
    ]);

    expect(merged).toStrictEqual({
      first: PHASE_METRIC,
      second: PHASE_METRIC,
    });
  });

  test("rejects duplicate metrics from two phases", () => {
    expect.hasAssertions();

    const duplicates = [
      { metrics: phaseMetric("first"), name: "one" },
      { metrics: phaseMetric("first"), name: "two" },
    ];

    expect(() => mergePhaseMetrics(duplicates)).toThrow(
      'duplicate metric "first"',
    );
  });
});

describe("performance comparison deltas", () => {
  test("computes solid-relative-to-react deltas per metric", () => {
    expect.hasAssertions();

    const comparison = buildComparison(reactMetrics(), solidMetrics());

    expect(comparison).toStrictEqual(expectedComparison());
  });

  test("tracks metrics present on only one side", () => {
    expect.hasAssertions();

    const comparison = buildComparison(
      phaseMetric("reactOnly"),
      phaseMetric("solidOnly"),
    );

    expect(comparison.metrics).toStrictEqual({});
    expect(comparison.missing).toStrictEqual({
      react: ["solidOnly"],
      solid: ["reactOnly"],
    });
  });
});
