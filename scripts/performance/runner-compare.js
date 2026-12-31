// Run React, Solid, or both benchmark targets in dev and production modes.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Comparison orchestration lists independent steps. */
/* eslint-disable eslint/max-lines-per-function -- Server setup and teardown stay together around measurements. */
/* eslint-disable eslint/no-await-in-loop -- Comparison runs share one browser and fixture directory and stay sequential. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser and server handles close in finally blocks. */
import nodePath from "node:path";

import budgetsModule from "./budgets.js";
import measureModule from "./measure.js";
import measurePhasesModule from "./measure-phases.js";
import planModule from "./plan.js";
import processesModule from "./processes.js";
import runSequentially from "./sequential.js";
import runnerComparisonModule from "./runner-comparison.js";
import runnerFixtureModule from "./runner-fixture.js";
import runnerIoModule from "./runner-io.js";
import runnerOutputModule from "./runner-output.js";
import runnerTargetsModule from "./runner-targets.js";

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./runner-types.js").Browser} Browser */
/** @typedef {import("./runner-types.js").ModeName} ModeName */
/** @typedef {import("./runner-types.js").RunResult} RunResult */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */
/** @typedef {import("./runner-types.js").UiName} UiName */

const { resolve } = nodePath,
  { COMPARISON_RUN_COUNT } = budgetsModule,
  { launchBrowser, measureFixturePhases } = measureModule,
  { errorText } = measurePhasesModule,
  { createFixturePlan } = planModule,
  { buildUi } = processesModule,
  { aggregateRuns, comparisonArtifact } = runnerComparisonModule,
  { measureThroughUi, withFixtureServer } = runnerFixtureModule,
  { environmentInfo, roundMetrics, writeJson } = runnerIoModule,
  { printComparisons } = runnerOutputModule,
  { selectedModes, selectedUis, uiDirectory } = runnerTargetsModule,
  ARTIFACT_DIR = "target/performance",
  COMPARISON_FILE = "comparison.json",
  EXIT_FAILURE = 1,
  EXIT_OK = 0;

/**
@param {{ readonly browser: Browser, readonly mode: ModeName, readonly options: RunnerOptions, readonly plan: FixturePlan, readonly ui: UiName }} input
@returns {Promise<RunResult>}
*/
const measureComparisonCase = async function measureComparisonCase({
  browser,
  mode,
  options,
  plan,
  ui,
}) {
  try {
    const result = await withFixtureServer({
      action: async (api) => {
        const measured = await measureThroughUi({
          apiPort: api.port,
          browser,
          measure: measureFixturePhases,
          mode,
          options,
          plan,
          ui,
        });
        return measured;
      },
      options,
      plan,
    });
    return {
      metrics: roundMetrics(result.metrics),
      phases: result.phases.map(({ error, name }) => {
        if (error === undefined) {
          return { name };
        }
        return { error, name };
      }),
    };
  } catch (error) {
    return { error: errorText(error), metrics: {}, phases: [] };
  }
};

/**
@param {{ readonly browser: Browser, readonly modeNames: readonly ModeName[], readonly options: RunnerOptions, readonly uiNames: readonly UiName[] }} input
@returns {Promise<Record<string, Record<string, Record<string, RunResult>>>>}
*/
const measureComparisonRuns = async function measureComparisonRuns({
  browser,
  modeNames,
  options,
  uiNames,
}) {
  /** @type {Record<string, Record<string, Record<string, RunResult>>>} */
  const runs = {};
  for (const mode of modeNames) {
    for (const ui of uiNames) {
      runs[ui] ??= {};
      runs[ui][mode] = {};
    }
    await runSequentially(options.sizes, async (size) => {
      const plan = createFixturePlan(size),
        /** @type {Record<string, RunResult[]>} */
        samples = {};
      for (const ui of uiNames) {
        samples[ui] = [];
      }
      for (let runIndex = 0; runIndex < COMPARISON_RUN_COUNT; runIndex += 1) {
        // Alternate which UI runs first each round so order effects (warm
        // Caches, teardown load) do not favour one UI in every sample.
        let orderedUis = uiNames;
        if (runIndex % 2 === 1) {
          orderedUis = uiNames.toReversed();
        }
        for (const ui of orderedUis) {
          console.log(
            `[bench] ${ui} ${mode} fixture ${size} run ${String(runIndex + 1)}/${String(COMPARISON_RUN_COUNT)}`,
          );
          samples[ui].push(
            await measureComparisonCase({ browser, mode, options, plan, ui }),
          );
        }
      }
      for (const ui of uiNames) {
        runs[ui][mode][String(size)] = aggregateRuns(samples[ui]);
      }
    });
  }
  return runs;
};

/**
@param {RunnerOptions} options
@param {readonly UiName[]} uiNames
@param {readonly ModeName[]} modeNames
@returns {void}
*/
const buildComparisonUis = function buildComparisonUis(
  options,
  uiNames,
  modeNames,
) {
  if (options.shouldSkipBuild || !modeNames.includes("prod")) {
    return;
  }
  for (const ui of uiNames) {
    console.log(`[bench] building ${ui} production bundle`);
    buildUi({ uiDirectory: uiDirectory(options.root, ui) });
  }
};

/**
@param {{ readonly browser: Browser, readonly modeNames: readonly ModeName[], readonly options: RunnerOptions, readonly uiNames: readonly UiName[] }} input
@returns {Promise<number>}
*/
const finishComparison = async function finishComparison({
  browser,
  modeNames,
  options,
  uiNames,
}) {
  const runs = await measureComparisonRuns({
      browser,
      modeNames,
      options,
      uiNames,
    }),
    environment = {
      ...environmentInfo(browser, options),
      comparisonRuns: COMPARISON_RUN_COUNT,
    },
    artifact = comparisonArtifact({
      environment,
      modeNames,
      runs,
      sizes: options.sizes,
      uiNames,
    }),
    artifactPath = resolve(options.root, ARTIFACT_DIR, COMPARISON_FILE);
  printComparisons({
    comparisons: artifact.comparisons,
    modeNames,
    runs,
    sizes: options.sizes,
    uiNames,
  });
  writeJson(artifactPath, artifact);
  console.log(`\nArtifact: ${artifactPath}`);
  for (const failure of artifact.failures) {
    console.error(`comparison failure: ${failure}`);
  }
  if (artifact.failures.length > 0) {
    console.error(`\n${artifact.failures.length} comparison failure(s).`);
    return EXIT_FAILURE;
  }
  console.log("\nAll comparison runs passed.");
  return EXIT_OK;
};

/**
@param {RunnerOptions} options
@returns {Promise<number>}
*/
const runComparisonBenchmark = async function runComparisonBenchmark(options) {
  const uiNames = selectedUis(options.ui),
    modeNames = selectedModes(options.mode);
  buildComparisonUis(options, uiNames, modeNames);
  const browser = await launchBrowser();
  try {
    return await finishComparison({ browser, modeNames, options, uiNames });
  } finally {
    await browser.close();
  }
};

const runnerCompareModule = {
  runComparisonBenchmark,
};

export default runnerCompareModule;
