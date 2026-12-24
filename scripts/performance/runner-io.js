// Baseline, environment and artifact I/O for the benchmark runner.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Runner I/O lists independent steps. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import nodePath from "node:path";

import metricsModule from "./metrics.js";

/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./metrics.js").ResultMap} ResultMap */
/** @typedef {import("./runner-types.js").BaselineFile} BaselineFile */
/** @typedef {import("./runner-types.js").Browser} Browser */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */

const { dirname, join } = nodePath,
  { roundTo } = metricsModule,
  BUDGET_TOLERANCE_DIGITS = 2;

/**
@param {string} root
@returns {string}
*/
const readPlaywrightVersion = function readPlaywrightVersion(root) {
  const packagePath = join(root, "node_modules", "playwright", "package.json"),
    parsed = /** @type {unknown} */ (
      JSON.parse(readFileSync(packagePath, "utf8"))
    );
  if (
    typeof parsed === "object" &&
    parsed !== null &&
    "version" in parsed &&
    typeof parsed.version === "string"
  ) {
    return parsed.version;
  }
  return "unknown";
};

/**
@param {string} root
@returns {string}
*/
const playwrightVersion = function playwrightVersion(root) {
  try {
    return readPlaywrightVersion(root);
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
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return recordValues(value).every((entry) => typeof entry === "number");
};

/**
@param {unknown} value
@returns {value is ResultMap}
*/
const isResultMap = function isResultMap(value) {
  if (typeof value !== "object" || value === null) {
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
    value !== null &&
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

const runnerIoModule = {
  environmentInfo,
  mergeBaselineFixtures,
  readBaseline,
  roundMetrics,
  writeJson,
};

export default runnerIoModule;
