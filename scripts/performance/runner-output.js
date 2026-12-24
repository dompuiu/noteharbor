// Print benchmark metric deltas against the checked-in baseline.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import metricsModule from "./metrics.js";

/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./runner-types.js").BaselineFile} BaselineFile */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */

const { computeDelta } = metricsModule;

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
@param {Readonly<Record<string, MetricRecord>>} fixtures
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

const runnerOutputModule = {
  printReports,
};

export default runnerOutputModule;
