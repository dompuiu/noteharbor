// Comparison artifact, failure report and side-by-side output tests.

/* eslint-disable eslint/one-var -- Test constants and helper declarations stay separate for readability. */
/* oxlint-disable eslint/max-lines-per-function -- Scenario tests keep setup and assertions together. */
/* oxlint-disable typescript/prefer-readonly-parameter-types -- Test fixture records are mutable. */
import { describe, expect, test, vi } from "vitest";
import measurePhasesModule from "../performance/measure-phases.js";
import performanceSupport from "./performance-support.js";
import runnerComparisonModule from "../performance/runner-comparison.js";
import runnerOutputModule from "../performance/runner-output.js";

const { SMALL_FIXTURE } = performanceSupport,
  { ALL_PHASE_NAMES } = measurePhasesModule,
  { buildComparison, comparisonArtifact, serializeRun } =
    runnerComparisonModule,
  { printComparisons } = runnerOutputModule,
  REACT_LCP = 100,
  SOLID_LCP = 90,
  LCP_DELTA = -10,
  LCP_PERCENT = -10,
  REACT_FPS = 10,
  SOLID_FPS = 15,
  ERROR_PHASE = "hover",
  ERROR_TEXT = "boom",
  FIXTURE_KEY = String(SMALL_FIXTURE);

/**
@param {readonly string[]} phases
@returns {readonly { readonly name: string }[]}
*/
const phaseStatuses = function phaseStatuses(phases) {
  return phases.map((name) => ({ name }));
};

/**
@param {Readonly<Record<string, number>>} metrics
@returns {import("../performance/runner-types.js").RunResult}
*/
const okRun = function okRun(metrics) {
  return {
    metrics,
    phases: phaseStatuses(ALL_PHASE_NAMES),
  };
};

/**
@param {number} value
@returns {Readonly<Record<string, number>>}
*/
const lcpMetric = function lcpMetric(value) {
  return { lcpMs: value };
};

/**
@param {Record<string, Record<string, Record<string, import("../performance/runner-types.js").RunResult>>>} runs
@returns {import("../performance/runner-types.js").ComparisonArtifact}
*/
const artifactFor = function artifactFor(runs) {
  return comparisonArtifact({
    environment: {},
    modeNames: ["dev"],
    runs,
    sizes: [SMALL_FIXTURE],
    uiNames: ["react", "solid"],
  });
};

/** @returns {Record<string, Record<string, Record<string, import("../performance/runner-types.js").RunResult>>>} */
const validRuns = function validRuns() {
  return {
    react: {
      dev: {
        [FIXTURE_KEY]: okRun({ lcpMs: REACT_LCP, scrollFps: REACT_FPS }),
      },
    },
    solid: {
      dev: {
        [FIXTURE_KEY]: okRun({ lcpMs: SOLID_LCP, scrollFps: SOLID_FPS }),
      },
    },
  };
};

/** @returns {import("../performance/runner-types.js").ComparisonArtifact} */
const validArtifact = function validArtifact() {
  return artifactFor(validRuns());
};

/** @returns {Record<string, Record<string, Record<string, import("../performance/runner-types.js").RunResult>>>} */
const errorRuns = function errorRuns() {
  const failedRun = {
    metrics: lcpMetric(SOLID_LCP),
    phases: [
      { error: ERROR_TEXT, name: ERROR_PHASE },
      ...phaseStatuses(ALL_PHASE_NAMES.filter((name) => name !== ERROR_PHASE)),
    ],
  };
  return {
    react: {
      dev: {
        [FIXTURE_KEY]: { error: "server failed", metrics: {}, phases: [] },
      },
    },
    solid: { dev: { [FIXTURE_KEY]: failedRun } },
  };
};

/** @returns {{ readonly comparisons: import("../performance/runner-types.js").ComparisonTree, readonly modeNames: readonly import("../performance/runner-types.js").ModeName[], readonly runs: import("../performance/runner-types.js").RunTree, readonly sizes: readonly number[], readonly uiNames: readonly import("../performance/runner-types.js").UiName[] }} */
const comparisonOutputInput = function comparisonOutputInput() {
  return {
    comparisons: {
      dev: {
        [FIXTURE_KEY]: buildComparison(
          { lcpMs: REACT_LCP },
          { lcpMs: SOLID_LCP },
        ),
      },
    },
    modeNames: ["dev"],
    runs: validRuns(),
    sizes: [SMALL_FIXTURE],
    uiNames: ["react", "solid"],
  };
};

/** @returns {readonly string[]} */
const capturedComparisonLines = function capturedComparisonLines() {
  const log = vi.spyOn(console, "log").mockReturnValue();
  try {
    printComparisons(comparisonOutputInput());
    return log.mock.calls.map((call) => String(call[0]));
  } finally {
    log.mockRestore();
  }
};

/**
@param {readonly string[]} lines
@returns {boolean}
*/
const hasLcpLine = function hasLcpLine(lines) {
  return lines.some((line) => line.includes("lcpMs"));
};

/**
@param {string} line
@returns {boolean}
*/
const hasDeltaText = function hasDeltaText(line) {
  return (
    line.includes("react") &&
    line.includes("solid") &&
    line.includes("delta -10 (-10%)") &&
    line.includes("solid win")
  );
};

/**
@param {readonly string[]} lines
@returns {boolean}
*/
const hasDeltaLine = function hasDeltaLine(lines) {
  return lines.some((line) => hasDeltaText(line));
};

describe("performance comparison artifact", () => {
  test("builds side-by-side runs and comparisons for both UIs", () => {
    expect.hasAssertions();

    const artifact = validArtifact(),
      comparison = artifact.comparisons.dev?.[FIXTURE_KEY],
      run = artifact.runs.react?.dev?.[FIXTURE_KEY];

    expect(artifact.failures).toStrictEqual([]);
    expect(comparison?.metrics.lcpMs.delta).toStrictEqual({
      absolute: LCP_DELTA,
      percent: LCP_PERCENT,
    });
    expect(run?.metrics).toStrictEqual({
      lcpMs: REACT_LCP,
      scrollFps: REACT_FPS,
    });
  });

  test("reports run errors, phase errors and missing metrics", () => {
    expect.hasAssertions();

    const artifact = artifactFor(errorRuns()),
      text = artifact.failures.join("\n");

    expect(text).toContain("react dev fixture 5000: server failed");
    expect(text).toContain("phase hover: boom");
    expect(text).toContain("missing from react");
  });

  test("flags missing phases and strips phase metric payloads", () => {
    expect.hasAssertions();

    const run = {
        metrics: lcpMetric(REACT_LCP),
        phases: [{ metrics: lcpMetric(REACT_LCP), name: "initial-load" }],
      },
      artifact = comparisonArtifact({
        environment: {},
        modeNames: ["dev"],
        runs: { react: { dev: { [FIXTURE_KEY]: run } } },
        sizes: [SMALL_FIXTURE],
        uiNames: ["react"],
      }),
      serialized = serializeRun(run);

    expect(artifact.failures.join("\n")).toContain("missing phase hover");
    expect(serialized.phases).toStrictEqual([{ name: "initial-load" }]);
    expect(serialized.metrics).toStrictEqual(lcpMetric(REACT_LCP));
  });
});

describe("performance comparison gating", () => {
  test("fails when a solid metric loses beyond tolerance", () => {
    expect.hasAssertions();

    const runs = validRuns();
    runs.solid.dev[FIXTURE_KEY] = okRun({
      lcpMs: 120,
      scrollFps: SOLID_FPS,
    });
    const artifact = artifactFor(runs),
      text = artifact.failures.join("\n");

    expect(text).toContain("solid lcpMs loss: 120 vs react 100");
  });

  test("fails when hover metrics are missing from solid", () => {
    expect.hasAssertions();

    const runs = validRuns();
    runs.react.dev[FIXTURE_KEY] = okRun({
      hoverPreviewImageRequests: 1,
      hoverPreviewMs: 130,
      lcpMs: REACT_LCP,
      scrollFps: REACT_FPS,
    });
    const artifact = artifactFor(runs),
      text = artifact.failures.join("\n");

    expect(text).toContain("hoverPreviewMs missing from solid");
    expect(text).toContain("hoverPreviewImageRequests missing from solid");
  });
});

describe("performance comparison output", () => {
  test("prints side-by-side values with delta and outcome", () => {
    expect.hasAssertions();

    const lines = capturedComparisonLines();

    expect(hasLcpLine(lines)).toBe(true);
    expect(hasDeltaLine(lines)).toBe(true);
  });
});
