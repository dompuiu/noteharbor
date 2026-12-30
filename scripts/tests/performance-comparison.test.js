// Comparison runner option, target, phase and delta tests.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */
/* oxlint-disable eslint/max-lines -- Comparison option, phase, gating and aggregation scenarios stay together. */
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
  { ALL_PHASE_NAMES, capturePhase, failedPhases, mergePhaseMetrics } =
    measurePhasesModule,
  { aggregateRuns, buildComparison } = runnerComparisonModule,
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
        outcome: "win",
        react: REACT_LCP,
        solid: SOLID_LCP,
      },
      scrollFps: {
        delta: { absolute: FPS_DELTA, percent: FPS_PERCENT },
        outcome: "win",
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

  test("keeps --update-baseline on a dev baseline run", () => {
    expect.hasAssertions();

    expectParseError(
      ["--update-baseline", "--ui", "both"],
      "--update-baseline requires a React or Solid dev baseline run",
    );
    expectParseError(
      ["--update-baseline", "--mode", "prod"],
      "--update-baseline requires a React or Solid dev baseline run",
    );
    const reactParsed = parseArguments(
        ["--update-baseline", "--ui", "react", "--mode", "dev"],
        REPO_ROOT,
      ),
      solidParsed = parseArguments(
        ["--update-baseline", "--ui", "solid", "--mode", "dev"],
        REPO_ROOT,
      );

    expect(reactParsed.shouldUpdateBaseline).toBe(true);
    expect(reactParsed.baselinePath).toBe(
      join(REPO_ROOT, "docs", "performance-baseline.json"),
    );
    expect(solidParsed.shouldUpdateBaseline).toBe(true);
    expect(solidParsed.baselinePath).toBe(
      join(REPO_ROOT, "docs", "performance-baseline-solid.json"),
    );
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
    expect(isBaselineRun({ mode: "dev", ui: "both" })).toBe(false);
  });

  test("treats the Solid dev run as a baseline run", () => {
    expect.hasAssertions();

    expect(isBaselineRun({ mode: "dev", ui: "solid" })).toBe(true);
    expect(isBaselineRun({ mode: "prod", ui: "solid" })).toBe(false);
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

  test("classifies wins, losses and ties within tolerance", () => {
    expect.hasAssertions();

    const comparison = buildComparison(
      { hoverPreviewMs: 100, initialRetainedHeapMb: 100, scrollFps: 10 },
      { hoverPreviewMs: 104, initialRetainedHeapMb: 106, scrollFps: 9.6 },
    );

    expect(comparison.metrics.hoverPreviewMs.outcome).toBe("tie");
    expect(comparison.metrics.initialRetainedHeapMb.outcome).toBe("loss");
    expect(comparison.metrics.scrollFps.outcome).toBe("tie");
  });

  test("leaves raw CDP node counts out of the comparison", () => {
    expect.hasAssertions();

    const comparison = buildComparison(
      { initialCdpNodes: 1800, initialRetainedHeapMb: 20 },
      { initialCdpNodes: 1900, initialRetainedHeapMb: 18 },
    );

    expect(Object.keys(comparison.metrics)).toStrictEqual([
      "initialRetainedHeapMb",
    ]);
    expect(comparison.missing).toStrictEqual({ react: [], solid: [] });
  });
});

/** @param {Readonly<Record<string, number>>} metrics @returns {import("../performance/runner-types.js").RunResult} */
const okSample = function okSample(metrics) {
  return {
    metrics,
    phases: ALL_PHASE_NAMES.map((name) => ({ name })),
  };
};

describe("performance comparison aggregation", () => {
  test("uses the median across three runs", () => {
    expect.hasAssertions();

    const aggregated = aggregateRuns([
      okSample({ lcpMs: 100, scrollFps: 10 }),
      okSample({ lcpMs: 120, scrollFps: 12 }),
      okSample({ lcpMs: 110, scrollFps: 11 }),
    ]);

    expect(aggregated.metrics).toStrictEqual({ lcpMs: 110, scrollFps: 11 });
    expect(aggregated.error).toBeUndefined();
    expect(aggregated.phases.every((phase) => phase.error === undefined)).toBe(
      true,
    );
  });

  test("keeps failed phases and missing metrics visible", () => {
    expect.hasAssertions();

    const failedSample = {
        error: ERROR_TEXT,
        metrics: {},
        phases: ALL_PHASE_NAMES.map((name) => ({ name })),
      },
      missingPhaseSample = okSample({ lcpMs: 110 }),
      missingPhase = {
        metrics: missingPhaseSample.metrics,
        phases: missingPhaseSample.phases.filter(
          (phase) => phase.name !== ERROR_PHASE,
        ),
      },
      aggregated = aggregateRuns([
        okSample({ lcpMs: 100 }),
        failedSample,
        missingPhase,
      ]);

    expect(aggregated.error).toContain(`run 2: ${ERROR_TEXT}`);
    expect(aggregated.error).toContain("metric lcpMs missing in run 2");
    expect(
      aggregated.phases.find((phase) => phase.name === ERROR_PHASE)?.error,
    ).toContain("missing in run 3");
  });
});
