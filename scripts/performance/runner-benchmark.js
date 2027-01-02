// Measure each fixture through the Rust API and Vite, then report and budget.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Measurement orchestration lists independent steps. */
/* eslint-disable eslint/max-lines-per-function -- Setup and teardown stay together around measurements. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser and server handles close in finally blocks. */
import budgetsModule from "./budgets.js";
import measureInteractionsModule from "./measure-interactions.js";
import measureModule from "./measure.js";
import metricsModule from "./metrics.js";
import nodePath from "node:path";
import planModule from "./plan.js";
import processesModule from "./processes.js";
import runSequentially from "./sequential.js";
import runnerCompareModule from "./runner-compare.js";
import runnerFixtureModule from "./runner-fixture.js";
import runnerIoModule from "./runner-io.js";
import runnerOutputModule from "./runner-output.js";
import runnerTargetsModule from "./runner-targets.js";

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./runner-types.js").BaselineFile} BaselineFile */
/** @typedef {import("./runner-types.js").Browser} Browser */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */

const { resolve } = nodePath,
  { BUDGETS, SOLID_BUDGETS } = budgetsModule,
  { measureAllNotes } = measureInteractionsModule,
  { launchBrowser, measureFixture } = measureModule,
  { evaluateBudgets, formatViolation, summarizeMetrics } = metricsModule,
  { createFixturePlan } = planModule,
  { buildServer } = processesModule,
  { runComparisonBenchmark } = runnerCompareModule,
  { measureThroughUi, withFixtureServer } = runnerFixtureModule,
  {
    environmentInfo,
    mergeBaselineFixtures,
    readBaseline,
    roundMetrics,
    writeJson,
  } = runnerIoModule,
  { printReports } = runnerOutputModule,
  { isBaselineRun } = runnerTargetsModule,
  ARTIFACT_DIR = "target/performance",
  ALL_NOTES_ARTIFACT = "all-notes-solid.json",
  LATEST_FILE = "latest.json",
  LATEST_SOLID_FILE = "latest-solid.json",
  EXIT_FAILURE = 1,
  EXIT_OK = 0,
  UI_CONFIG = {
    react: { budgets: BUDGETS, latestFile: LATEST_FILE },
    solid: { budgets: SOLID_BUDGETS, latestFile: LATEST_SOLID_FILE },
  };

/**
@param {RunnerOptions} options
@returns {"react" | "solid"}
*/
const baselineUi = function baselineUi(options) {
  if (options.ui === "solid") {
    return "solid";
  }
  return "react";
};

/**
@param {{ readonly browser: Browser, readonly options: RunnerOptions, readonly plan: FixturePlan }} input
@returns {Promise<MetricRecord>}
*/
const runFixtureBenchmark = async function runFixtureBenchmark({
  browser,
  options,
  plan,
}) {
  return withFixtureServer({
    action: async (api) => {
      const metrics = await measureThroughUi({
        apiPort: api.port,
        browser,
        measure: measureFixture,
        mode: "dev",
        options,
        plan,
        ui: baselineUi(options),
      });
      return roundMetrics(metrics);
    },
    options,
    plan,
  });
};

/**
@param {Browser} browser
@param {RunnerOptions} options
@returns {Promise<Record<string, MetricRecord>>}
*/
const measureAllFixtures = async function measureAllFixtures(browser, options) {
  /** @type {Record<string, MetricRecord>} */
  const fixtures = {};
  await runSequentially(options.sizes, async (size) => {
    const plan = createFixturePlan(size);
    fixtures[String(size)] = await runFixtureBenchmark({
      browser,
      options,
      plan,
    });
  });
  return fixtures;
};

/**
@param {readonly import("./metrics.js").BudgetViolation[]} violations
@param {Readonly<Record<string, MetricRecord>>} fixtures
@returns {number}
*/
const reportViolations = function reportViolations(violations, fixtures) {
  for (const violation of violations) {
    console.error(`budget violation: ${formatViolation(violation)}`);
  }
  if (violations.length > 0) {
    console.error(`\n${violations.length} budget violation(s).`);
    return EXIT_FAILURE;
  }
  console.log(`\nAll ${Object.keys(fixtures).length} fixture budgets passed.`);
  return EXIT_OK;
};

/**
@param {{ readonly baseline: BaselineFile | undefined, readonly environment: Readonly<Record<string, unknown>>, readonly fixtures: Readonly<Record<string, MetricRecord>>, readonly options: RunnerOptions }} input
@returns {void}
*/
const updateBaselineIfRequested = function updateBaselineIfRequested({
  baseline,
  environment,
  fixtures,
  options,
}) {
  if (!options.shouldUpdateBaseline) {
    return;
  }
  writeJson(options.baselinePath, {
    environment,
    fixtures: mergeBaselineFixtures(baseline, fixtures),
  });
  console.log(`Baseline updated: ${options.baselinePath}`);
};

/**
@param {{ readonly browser: Browser, readonly options: RunnerOptions }} input
@returns {Promise<number>}
*/
const finishBenchmark = async function finishBenchmark({ browser, options }) {
  const ui = baselineUi(options),
    { budgets, latestFile } = UI_CONFIG[ui],
    fixtures = await measureAllFixtures(browser, options),
    baseline = readBaseline(options.baselinePath),
    violations = evaluateBudgets(fixtures, budgets),
    environment = environmentInfo(browser, options),
    artifactPath = resolve(options.root, ARTIFACT_DIR, latestFile);
  printReports(fixtures, options, baseline);
  writeJson(artifactPath, { budgets: { violations }, environment, fixtures });
  console.log(`\nArtifact: ${artifactPath}`);
  const code = reportViolations(violations, fixtures);
  if (code === EXIT_OK) {
    updateBaselineIfRequested({ baseline, environment, fixtures, options });
  }
  return code;
};

/**
@param {RunnerOptions} options
@returns {Promise<number>}
*/
const runBenchmark = async function runBenchmark(options) {
  if (!options.shouldSkipBuild) {
    console.log("[bench] building Rust editor server");
    buildServer({ root: options.root });
  }
  if (!isBaselineRun(options)) {
    return runComparisonBenchmark(options);
  }
  const browser = await launchBrowser();
  try {
    return await finishBenchmark({ browser, options });
  } finally {
    await browser.close();
  }
};

/**
@param {number} runs
@returns {(measureOptions: import("./measure-types.js").FixtureMeasureOptions) => Promise<MetricRecord[]>}
*/
const createAllNotesRunsMeasure = function createAllNotesRunsMeasure(runs) {
  return async function measureAllNotesRunsForFixture(measureOptions) {
    /** @type {MetricRecord[]} */
    const measurements = [];
    await runSequentially(
      Array.from({ length: runs }, (_, index) => index),
      async () => {
        measurements.push(await measureAllNotes(measureOptions));
      },
    );
    return measurements;
  };
};

/**
@param {Browser} browser
@param {RunnerOptions} options
@param {number} runs
@returns {Promise<MetricRecord[]>}
*/
const measureAllNotesFixture = async function measureAllNotesFixture(
  browser,
  options,
  runs,
) {
  const plan = createFixturePlan(options.sizes[0]);
  return withFixtureServer({
    action: async function action(api) {
      return measureThroughUi({
        apiPort: api.port,
        browser,
        measure: createAllNotesRunsMeasure(runs),
        mode: "dev",
        options,
        plan,
        ui: "solid",
      });
    },
    options,
    plan,
  });
};

/**
@param {{ readonly options: RunnerOptions, readonly runs: number }} input
@returns {Promise<number>}
*/
const runAllNotesBenchmark = async function runAllNotesBenchmark({
  options,
  runs,
}) {
  if (!options.shouldSkipBuild) {
    console.log("[bench] building Rust editor server");
    buildServer({ root: options.root });
  }
  const browser = await launchBrowser();
  try {
    const measurements = await measureAllNotesFixture(browser, options, runs),
      summary = summarizeMetrics(measurements),
      environment = environmentInfo(browser, options),
      artifactPath = resolve(options.root, ARTIFACT_DIR, ALL_NOTES_ARTIFACT),
      artifact = { environment, runs: measurements, summary };
    writeJson(artifactPath, artifact);
    console.log(JSON.stringify(artifact, undefined, 2));
    console.log(`\nArtifact: ${artifactPath}`);
    return EXIT_OK;
  } finally {
    await browser.close();
  }
};

const runnerBenchmarkModule = {
  runAllNotesBenchmark,
  runBenchmark,
};

export default runnerBenchmarkModule;
