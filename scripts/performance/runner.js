// Real-browser performance benchmark runner.
//
// Seeds deterministic SQLite fixtures, starts the Rust API and Vite dev server
// For each fixture size, drives Chromium through Playwright with CPU
// Throttling, compares results with the checked-in baseline, enforces budgets,
// And writes the JSON artifact under `target/performance/`.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- CLI orchestration lists build, fixture, report and budget steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Server and browser handles close in finally blocks. */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import nodePath from "node:path";

import budgetsModule from "./budgets.js";
import entryPath from "../entry.js";
import fixturesModule from "./fixtures.js";
import measureModule from "./measure.js";
import metricsModule from "./metrics.js";
import planModule from "./plan.js";
import processesModule from "./processes.js";

/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./metrics.js").ResultMap} ResultMap */
/** @typedef {import("playwright").Browser} Browser */
/** @typedef {{ readonly environment?: Readonly<Record<string, unknown>>, readonly fixtures: ResultMap }} BaselineFile */
/** @typedef {{ readonly baselinePath: string, readonly root: string, readonly shouldSkipBuild: boolean, readonly shouldUpdateBaseline: boolean, readonly sizes: readonly number[], readonly throttleRate: number }} RunnerOptions */
/** @typedef {{ readonly baselinePath: string, readonly shouldSkipBuild: boolean, readonly shouldUpdateBaseline: boolean, readonly sizes: readonly number[], readonly throttleRate: number }} ParsedOptions */
/** @typedef {{ readonly baselinePath?: string, readonly shouldSkipBuild?: boolean, readonly shouldUpdateBaseline?: boolean, readonly sizes?: readonly number[], readonly throttleRate?: number }} OptionUpdate */

const { dirname, join, resolve } = nodePath,
  { BUDGETS } = budgetsModule,
  { seedDatabase } = fixturesModule,
  { launchBrowser, measureFixture, warmupApp } = measureModule,
  { computeDelta, evaluateBudgets, formatViolation, roundTo } = metricsModule,
  { FIXTURE_SIZES, createFixturePlan } = planModule,
  {
    buildServer,
    initializeSchema,
    serverBinaryPath,
    startServer,
    startVite,
    stopAllProcesses,
    stopProcess,
  } = processesModule,
  ARTIFACT_DIR = "target/performance",
  FIXTURES_DIR = "fixtures",
  LATEST_FILE = "latest.json",
  BASELINE_DEFAULT = join("docs", "performance-baseline.json"),
  BUDGET_TOLERANCE_DIGITS = 2,
  DEFAULT_THROTTLE_RATE = 4,
  MIN_THROTTLE_RATE = 1,
  EXIT_USAGE = 2,
  EXIT_FAILURE = 1,
  EXIT_OK = 0,
  THROTTLE_ENV = "NOTE_HARBOR_BENCH_THROTTLE",
  SIGHUP_EXIT = 129,
  SIGINT_EXIT = 130,
  SIGQUIT_EXIT = 131,
  SIGTERM_EXIT = 143,
  USAGE =
    "usage: pnpm benchmark [-- --sizes 5000,20000] [-- --update-baseline] [-- --baseline path] [-- --skip-build] [-- --throttle n]";

/**
@param {string} message
@returns {Error & { readonly exitCode: number }}
*/
const usageError = function usageError(message) {
  return Object.assign(new Error(`${message}\n${USAGE}`), {
    exitCode: EXIT_USAGE,
  });
};

/**
@param {string} raw
@returns {readonly number[]}
*/
const parseSizes = function parseSizes(raw) {
  if (raw.toLowerCase() === "all") {
    return FIXTURE_SIZES;
  }
  const sizes = raw.split(",").map((part) => Number(part.trim()));
  for (const size of sizes) {
    if (!Number.isInteger(size) || !FIXTURE_SIZES.includes(size)) {
      throw usageError(`unknown fixture size in "${raw}"`);
    }
  }
  return [...new Set(sizes)].toSorted((left, right) => left - right);
};

/**
@param {string} raw
@returns {number}
*/
const parseThrottle = function parseThrottle(raw) {
  const rate = Number(raw);
  if (!Number.isFinite(rate) || rate < MIN_THROTTLE_RATE) {
    throw usageError(`invalid throttle rate "${raw}"`);
  }
  return rate;
};

/**
@param {string} argument
@param {string} nextArgument
@param {string} root
@returns {OptionUpdate}
*/
const parseOption = function parseOption(argument, nextArgument, root) {
  switch (argument) {
    case "--baseline": {
      return { baselinePath: resolve(root, nextArgument) };
    }
    case "--sizes": {
      return { sizes: parseSizes(nextArgument) };
    }
    case "--throttle": {
      return { throttleRate: parseThrottle(nextArgument) };
    }
    case "--skip-build": {
      return { shouldSkipBuild: true };
    }
    case "--update-baseline": {
      return { shouldUpdateBaseline: true };
    }
    default: {
      throw usageError(`unknown option "${argument}"`);
    }
  }
};

/**
@param {readonly string[]} arguments_
@param {string} root
@returns {ParsedOptions}
*/
const parseArguments = function parseArguments(arguments_, root) {
  const options = {
    baselinePath: resolve(root, BASELINE_DEFAULT),
    shouldSkipBuild: false,
    shouldUpdateBaseline: false,
    sizes: FIXTURE_SIZES,
    throttleRate: parseThrottle(
      process.env[THROTTLE_ENV] ?? String(DEFAULT_THROTTLE_RATE),
    ),
  };
  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index];
    if (argument === "--") {
      continue;
    }
    let nextArgument = "";
    const hasValue = ["--baseline", "--sizes", "--throttle"].includes(argument);
    if (hasValue) {
      index += 1;
      if (index >= arguments_.length) {
        throw usageError(`missing value for ${argument}`);
      }
      const candidate = arguments_[index];
      if (candidate === "" || candidate.startsWith("--")) {
        throw usageError(`missing value for ${argument}`);
      }
      nextArgument = candidate;
    }
    const update = parseOption(argument, nextArgument, root);
    Object.assign(options, update);
  }
  return options;
};

/**
@param {string} root
@returns {string}
*/
const playwrightVersion = function playwrightVersion(root) {
  try {
    const packagePath = join(
        root,
        "node_modules",
        "playwright",
        "package.json",
      ),
      parsed = /** @type {unknown} */ (
        JSON.parse(readFileSync(packagePath, "utf8"))
      );
    if (
      typeof parsed === "object" &&
      parsed != undefined &&
      "version" in parsed &&
      typeof parsed.version === "string"
    ) {
      return parsed.version;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
};

/**
@param {Browser} browser
@param {RunnerOptions} options
@returns {Readonly<Record<string, unknown>>}
*/
const environmentInfo = function environmentInfo(browser, options) {
  const now = new Date();
  return {
    chromium: browser.version(),
    cpuThrottle: options.throttleRate,
    generatedAt: now.toISOString(),
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    playwright: playwrightVersion(options.root),
  };
};

/**
@param {MetricRecord} metrics
@returns {MetricRecord}
*/
const roundMetrics = function roundMetrics(metrics) {
  /** @type {Record<string, number>} */
  const rounded = {};
  for (const [name, value] of Object.entries(metrics)) {
    rounded[name] = roundTo(value, BUDGET_TOLERANCE_DIGITS);
  }
  return rounded;
};

/**
@param {{ readonly api: import("./processes.js").ServerHandle, readonly browser: Browser, readonly options: RunnerOptions, readonly plan: FixturePlan, readonly uiDirectory: string }} input
@returns {Promise<MetricRecord>}
*/
const measureOnVite = async function measureOnVite({
  api,
  browser,
  options,
  plan,
  uiDirectory,
}) {
  const vite = await startVite({
    apiPort: api.port,
    uiDirectory,
  });
  try {
    await warmupApp(browser, vite.url, plan);
    const metrics = await measureFixture({
      baseUrl: vite.url,
      browser,
      plan,
      throttleRate: options.throttleRate,
    });
    return roundMetrics(metrics);
  } finally {
    await stopProcess(vite.child);
  }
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
  const fixtureDirectory = join(
      options.root,
      ARTIFACT_DIR,
      FIXTURES_DIR,
      String(plan.size),
    ),
    binaryPath = serverBinaryPath({ root: options.root }),
    uiDirectory = join(options.root, "apps", "editor", "ui-react");
  rmSync(fixtureDirectory, { force: true, recursive: true });
  mkdirSync(fixtureDirectory, { recursive: true });
  await initializeSchema({ binaryPath, dataDir: fixtureDirectory });
  const seeded = seedDatabase({ dataDir: fixtureDirectory, plan });
  console.log(
    `[bench] fixture ${plan.size}: ${seeded.notes} notes, ${plan.collections.length} collections, ${seeded.showcaseCards} showcase cards, ${seeded.imageFiles} image files`,
  );
  const api = await startServer({ binaryPath, dataDir: fixtureDirectory });
  try {
    return await measureOnVite({
      api,
      browser,
      options,
      plan,
      uiDirectory,
    });
  } finally {
    await stopProcess(api.child);
  }
};

/**
@param {object} value
@returns {unknown[]}
*/
const recordValues = function recordValues(value) {
  return Array.from(Object.keys(value), (key) => {
    const entry = /** @type {unknown} */ (Reflect.get(value, key));
    return entry;
  });
};

/**
@param {unknown} value
@returns {value is Readonly<Record<string, number>>}
*/
const isNumberRecord = function isNumberRecord(value) {
  if (typeof value !== "object" || value == undefined) {
    return false;
  }
  return recordValues(value).every((entry) => typeof entry === "number");
};

/**
@param {unknown} value
@returns {value is ResultMap}
*/
const isResultMap = function isResultMap(value) {
  if (typeof value !== "object" || value == undefined) {
    return false;
  }
  return recordValues(value).every((entry) => isNumberRecord(entry));
};

/**
@param {unknown} value
@returns {value is BaselineFile}
*/
const isBaselineFile = function isBaselineFile(value) {
  return (
    typeof value === "object" &&
    value != undefined &&
    "fixtures" in value &&
    isResultMap(value.fixtures)
  );
};

/**
@param {string} path
@returns {BaselineFile | undefined}
*/
const readBaseline = function readBaseline(path) {
  if (!existsSync(path)) {
    return void 0;
  }
  const parsed = /** @type {unknown} */ (
    JSON.parse(readFileSync(path, "utf8"))
  );
  if (!isBaselineFile(parsed)) {
    throw new Error(`baseline ${path} has no fixtures map`);
  }
  return parsed;
};

/**
@param {BaselineFile | undefined} baseline
@param {ResultMap} fixtures
@returns {ResultMap}
*/
const mergeBaselineFixtures = function mergeBaselineFixtures(
  baseline,
  fixtures,
) {
  /** @type {Record<string, MetricRecord>} */
  const merged = {};
  if (baseline !== undefined) {
    Object.assign(merged, baseline.fixtures);
  }
  Object.assign(merged, fixtures);
  return merged;
};

/**
@param {string} path
@param {unknown} data
@returns {void}
*/
const writeJson = function writeJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, undefined, 2)}\n`);
};

/**
@param {number} value
@returns {string}
*/
const signed = function signed(value) {
  let text = String(value);
  if (value > 0) {
    text = `+${text}`;
  }
  return text;
};

/**
@param {number | undefined} baseline
@param {number} current
@returns {string}
*/
const deltaText = function deltaText(baseline, current) {
  if (baseline === undefined) {
    return "baseline n/a";
  }
  const delta = computeDelta(current, baseline);
  let change = "0";
  if (delta.absolute !== undefined) {
    change = signed(delta.absolute);
  }
  if (delta.percent === undefined) {
    return `baseline ${baseline} (${change})`;
  }
  return `baseline ${baseline} (${change}, ${signed(delta.percent)}%)`;
};

/**
@param {string} size
@param {MetricRecord} metrics
@param {BaselineFile | undefined} baseline
@returns {void}
*/
const printFixtureReport = function printFixtureReport(
  size,
  metrics,
  baseline,
) {
  console.log(`\nFixture ${size}`);
  const baselineMetrics = baseline?.fixtures[size] ?? {};
  for (const [name, value] of Object.entries(metrics)) {
    console.log(
      `  ${name}: ${value}  ${deltaText(baselineMetrics[name], value)}`,
    );
  }
};

/**
@param {Record<string, MetricRecord>} fixtures
@param {RunnerOptions} options
@param {BaselineFile | undefined} baseline
@returns {void}
*/
const printReports = function printReports(fixtures, options, baseline) {
  console.log(`\nBaseline: ${options.baselinePath}`);
  for (const size of options.sizes) {
    printFixtureReport(String(size), fixtures[String(size)], baseline);
  }
};

/**
@param {{ readonly browser: Browser, readonly options: RunnerOptions }} input
@returns {Promise<number>}
*/
const finishBenchmark = async function finishBenchmark({ browser, options }) {
  /** @type {Record<string, MetricRecord>} */
  const fixtures = {};
  for (const size of options.sizes) {
    const plan = createFixturePlan(size);
    fixtures[String(size)] = await runFixtureBenchmark({
      browser,
      options,
      plan,
    });
  }
  const baseline = readBaseline(options.baselinePath),
    violations = evaluateBudgets(fixtures, BUDGETS),
    environment = environmentInfo(browser, options),
    artifactPath = resolve(options.root, ARTIFACT_DIR, LATEST_FILE);
  printReports(fixtures, options, baseline);
  writeJson(artifactPath, {
    budgets: { violations },
    environment,
    fixtures,
  });
  console.log(`\nArtifact: ${artifactPath}`);
  for (const violation of violations) {
    console.error(`budget violation: ${formatViolation(violation)}`);
  }
  if (violations.length > 0) {
    console.error(`\n${violations.length} budget violation(s).`);
    return EXIT_FAILURE;
  }
  console.log(`\nAll ${Object.keys(fixtures).length} fixture budgets passed.`);
  if (options.shouldUpdateBaseline) {
    writeJson(options.baselinePath, {
      environment,
      fixtures: mergeBaselineFixtures(baseline, fixtures),
    });
    console.log(`Baseline updated: ${options.baselinePath}`);
  }
  return EXIT_OK;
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

/**
@param {number} code
@returns {Promise<void>}
*/
const handleSignal = async function handleSignal(code) {
  await stopAllProcesses();
  process.exitCode = code;
};

/** @returns {void} */
const installSignalCleanup = function installSignalCleanup() {
  process.once("SIGHUP", () => {
    void handleSignal(SIGHUP_EXIT);
  });
  process.once("SIGINT", () => {
    void handleSignal(SIGINT_EXIT);
  });
  process.once("SIGQUIT", () => {
    void handleSignal(SIGQUIT_EXIT);
  });
  process.once("SIGTERM", () => {
    void handleSignal(SIGTERM_EXIT);
  });
};

/**
@param {readonly string[]} arguments_
@returns {Promise<number>}
*/
const main = async function main(arguments_) {
  const root = resolve(import.meta.dirname, "..", "..");
  installSignalCleanup();
  try {
    const options = parseArguments(arguments_, root);
    try {
      return await runBenchmark({
        ...options,
        root,
      });
    } catch (error) {
      let detail = String(error);
      if (error instanceof Error && error.stack !== undefined) {
        detail = error.stack;
      }
      console.error(detail);
      return EXIT_FAILURE;
    } finally {
      await stopAllProcesses();
    }
  } catch (error) {
    let code = EXIT_FAILURE,
      message = String(error);
    if (
      typeof error === "object" &&
      error != undefined &&
      "exitCode" in error &&
      typeof error.exitCode === "number"
    ) {
      code = error.exitCode;
    }
    if (error instanceof Error) {
      message = error.message;
    }
    console.error(message);
    return code;
  }
};

/**
@param {number} code
@returns {void}
*/
const setExitCode = function setExitCode(code) {
  process.exitCode = code;
};

const runnerModule = {
  mergeBaselineFixtures,
  parseArguments,
};

if (entryPath(process.argv[1]) === realpathSync(import.meta.filename)) {
  setExitCode(await main(process.argv.slice(2)));
}

export default runnerModule;
