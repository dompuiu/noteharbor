// Measure each fixture through the Rust API and Vite, then report and budget.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Measurement orchestration lists independent steps. */
/* eslint-disable eslint/max-lines-per-function -- Setup and teardown stay together around measurements. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser and server handles close in finally blocks. */
import nodePath from "node:path";

import budgetsModule from "./budgets.js";
import measureModule from "./measure.js";
import metricsModule from "./metrics.js";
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
  { launchBrowser, measureFixture } = measureModule,
  { evaluateBudgets, formatViolation } = metricsModule,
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

const runnerBenchmarkModule = {
  runBenchmark,
};

export default runnerBenchmarkModule;
