// Measure each fixture through the Rust API and Vite, then report and budget.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Measurement orchestration lists independent steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser and server handles close in finally blocks. */
import { mkdirSync, rmSync } from "node:fs";
import nodePath from "node:path";

import budgetsModule from "./budgets.js";
import fixturesModule from "./fixtures.js";
import measureModule from "./measure.js";
import metricsModule from "./metrics.js";
import planModule from "./plan.js";
import processesModule from "./processes.js";
import runSequentially from "./sequential.js";
import runnerIoModule from "./runner-io.js";
import runnerOutputModule from "./runner-output.js";

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./runner-types.js").BaselineFile} BaselineFile */
/** @typedef {import("./runner-types.js").Browser} Browser */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */

const { join, resolve } = nodePath,
  { BUDGETS } = budgetsModule,
  { seedDatabase } = fixturesModule,
  { launchBrowser, measureFixture, warmupApp } = measureModule,
  { evaluateBudgets, formatViolation } = metricsModule,
  { createFixturePlan } = planModule,
  {
    buildServer,
    initializeSchema,
    serverBinaryPath,
    startServer,
    startVite,
    stopProcess,
  } = processesModule,
  {
    environmentInfo,
    mergeBaselineFixtures,
    readBaseline,
    roundMetrics,
    writeJson,
  } = runnerIoModule,
  { printReports } = runnerOutputModule,
  ARTIFACT_DIR = "target/performance",
  FIXTURES_DIR = "fixtures",
  LATEST_FILE = "latest.json",
  EXIT_FAILURE = 1,
  EXIT_OK = 0;

/**
@param {{ readonly browser: Browser, readonly options: RunnerOptions, readonly plan: FixturePlan, readonly url: string }} input
@returns {Promise<MetricRecord>}
*/
const measureThroughVite = async function measureThroughVite({
  browser,
  options,
  plan,
  url,
}) {
  await warmupApp(browser, url, plan);
  const metrics = await measureFixture({
    baseUrl: url,
    browser,
    plan,
    throttleRate: options.throttleRate,
  });
  return roundMetrics(metrics);
};

/**
@param {{ readonly api: import("./process-servers.js").ServerHandle, readonly browser: Browser, readonly options: RunnerOptions, readonly plan: FixturePlan }} input
@returns {Promise<MetricRecord>}
*/
const measureOnVite = async function measureOnVite({
  api,
  browser,
  options,
  plan,
}) {
  const uiDirectory = join(options.root, "apps", "editor", "ui-react"),
    vite = await startVite({ apiPort: api.port, uiDirectory });
  try {
    return await measureThroughVite({
      browser,
      options,
      plan,
      url: vite.url,
    });
  } finally {
    await stopProcess(vite.child);
  }
};

/**
@param {RunnerOptions} options
@param {FixturePlan} plan
@returns {string}
*/
const prepareFixtureDirectory = function prepareFixtureDirectory(
  options,
  plan,
) {
  const fixtureDirectory = join(
    options.root,
    ARTIFACT_DIR,
    FIXTURES_DIR,
    String(plan.size),
  );
  rmSync(fixtureDirectory, { force: true, recursive: true });
  mkdirSync(fixtureDirectory, { recursive: true });
  return fixtureDirectory;
};

/**
@param {RunnerOptions} options
@param {FixturePlan} plan
@param {string} fixtureDirectory
@returns {Promise<string>}
*/
const seedFixtureDatabase = async function seedFixtureDatabase(
  options,
  plan,
  fixtureDirectory,
) {
  const binaryPath = serverBinaryPath({ root: options.root });
  await initializeSchema({ binaryPath, dataDir: fixtureDirectory });
  const seeded = seedDatabase({ dataDir: fixtureDirectory, plan });
  console.log(
    `[bench] fixture ${plan.size}: ${seeded.notes} notes, ${plan.collections.length} collections, ${seeded.showcaseCards} showcase cards, ${seeded.imageFiles} image files`,
  );
  return binaryPath;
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
  const fixtureDirectory = prepareFixtureDirectory(options, plan),
    binaryPath = await seedFixtureDatabase(options, plan, fixtureDirectory),
    api = await startServer({ binaryPath, dataDir: fixtureDirectory });
  try {
    return await measureOnVite({ api, browser, options, plan });
  } finally {
    await stopProcess(api.child);
  }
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
  const fixtures = await measureAllFixtures(browser, options),
    baseline = readBaseline(options.baselinePath),
    violations = evaluateBudgets(fixtures, BUDGETS),
    environment = environmentInfo(browser, options),
    artifactPath = resolve(options.root, ARTIFACT_DIR, LATEST_FILE);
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
