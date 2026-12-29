// Prepare deterministic fixture directories and seed their SQLite data.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines-per-function -- Server setup and teardown stay together around measurements. */
import { mkdirSync, rmSync } from "node:fs";
import nodePath from "node:path";

import fixturesModule from "./fixtures.js";
import measureModule from "./measure.js";
import processChildrenModule from "./process-children.js";
import processServersModule from "./process-servers.js";
import processViteModule from "./process-vite.js";
import processesModule from "./processes.js";
import runnerTargetsModule from "./runner-targets.js";

/** @typedef {import("./measure-types.js").FixtureMeasureOptions} FixtureMeasureOptions */
/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./process-servers.js").ServerHandle} ServerHandle */
/** @typedef {import("./runner-types.js").Browser} Browser */
/** @typedef {import("./runner-types.js").ModeName} ModeName */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */
/** @typedef {import("./runner-types.js").UiName} UiName */

const { join } = nodePath,
  { seedDatabase } = fixturesModule,
  { warmupApp } = measureModule,
  { stopProcess } = processChildrenModule,
  { startServer } = processServersModule,
  { startPreview, startVite } = processViteModule,
  { initializeSchema, serverBinaryPath } = processesModule,
  { uiDirectory } = runnerTargetsModule,
  ARTIFACT_DIR = "target/performance",
  FIXTURES_DIR = "fixtures";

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
@template T
@param {{ readonly action: (api: ServerHandle) => Promise<T>, readonly options: RunnerOptions, readonly plan: FixturePlan }} input
@returns {Promise<T>}
*/
const withFixtureServer = async function withFixtureServer({
  action,
  options,
  plan,
}) {
  const fixtureDirectory = prepareFixtureDirectory(options, plan),
    binaryPath = await seedFixtureDatabase(options, plan, fixtureDirectory),
    api = await startServer({ binaryPath, dataDir: fixtureDirectory });
  try {
    return await action(api);
  } finally {
    await stopProcess(api.child);
  }
};

/**
@param {{ readonly apiPort: number, readonly mode: ModeName, readonly options: RunnerOptions, readonly ui: UiName }} input
@returns {Promise<ServerHandle>}
*/
const startUiServer = async function startUiServer({
  apiPort,
  mode,
  options,
  ui,
}) {
  const directory = uiDirectory(options.root, ui);
  if (mode === "prod") {
    return startPreview({ apiPort, uiDirectory: directory });
  }
  return startVite({ apiPort, uiDirectory: directory });
};

/**
@template T
@param {{ readonly apiPort: number, readonly browser: Browser, readonly measure: (options: FixtureMeasureOptions) => Promise<T>, readonly mode: ModeName, readonly options: RunnerOptions, readonly plan: FixturePlan, readonly ui: UiName }} input
@returns {Promise<T>}
*/
const measureThroughUi = async function measureThroughUi({
  apiPort,
  browser,
  measure,
  mode,
  options,
  plan,
  ui,
}) {
  const server = await startUiServer({ apiPort, mode, options, ui });
  try {
    await warmupApp({
      baseUrl: server.url,
      browser,
      plan,
      shouldWaitForOverlay: mode === "dev",
    });
    return await measure({
      baseUrl: server.url,
      browser,
      plan,
      throttleRate: options.throttleRate,
    });
  } finally {
    await stopProcess(server.child);
  }
};

const runnerFixtureModule = {
  measureThroughUi,
  withFixtureServer,
};

export default runnerFixtureModule;
