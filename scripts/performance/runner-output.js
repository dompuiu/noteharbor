// Print benchmark metric deltas against the checked-in baseline.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import metricsModule from "./metrics.js";

/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./runner-types.js").BaselineFile} BaselineFile */
/** @typedef {import("./runner-types.js").Comparison} Comparison */
/** @typedef {import("./runner-types.js").ComparisonMetric} ComparisonMetric */
/** @typedef {import("./runner-types.js").ComparisonTree} ComparisonTree */
/** @typedef {import("./runner-types.js").ModeName} ModeName */
/** @typedef {import("./runner-types.js").RunResult} RunResult */
/** @typedef {import("./runner-types.js").RunTree} RunTree */
/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */
/** @typedef {import("./runner-types.js").UiName} UiName */

const { computeDelta } = metricsModule,
  METRIC_WIDTH = 38,
  VALUE_WIDTH = 12,
  METRIC_INDENT = "  ",
  OUTCOME_LABELS =
    /** @type {Readonly<Record<import("./metrics.js").ComparisonOutcome, string>>} */ ({
      loss: "solid loss",
      tie: "tie",
      win: "solid win",
    });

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

/**
@param {ComparisonMetric} entry
@returns {string}
*/
const comparisonDeltaText = function comparisonDeltaText(entry) {
  const { absolute, percent } = entry.delta;
  if (absolute === undefined) {
    return "delta n/a";
  }
  if (percent === undefined) {
    return `delta ${signed(absolute)}`;
  }
  return `delta ${signed(absolute)} (${signed(percent)}%)`;
};

/**
@param {string} name
@param {ComparisonMetric} entry
@returns {string}
*/
const comparisonRow = function comparisonRow(name, entry) {
  const reactValue = String(entry.react).padStart(VALUE_WIDTH),
    solidValue = String(entry.solid).padStart(VALUE_WIDTH);
  return `  ${name.padEnd(METRIC_WIDTH)} react ${reactValue}  solid ${solidValue}  ${comparisonDeltaText(entry)}  ${OUTCOME_LABELS[entry.outcome]}`;
};

/**
@param {string} ui
@param {RunResult | undefined} run
@returns {void}
*/
const printRunProblems = function printRunProblems(ui, run) {
  if (run === undefined) {
    console.log(`  ${ui}: missing run`);
    return;
  }
  if (run.error !== undefined) {
    console.log(`  ${ui} error: ${run.error}`);
  }
  for (const phase of run.phases) {
    if (phase.error !== undefined) {
      console.log(`  ${ui} phase ${phase.name} failed: ${phase.error}`);
    }
  }
};

/**
@param {string} ui
@param {RunResult} run
@returns {void}
*/
const printSingleRun = function printSingleRun(ui, run) {
  console.log(`  ${ui}:`);
  const names = Object.keys(run.metrics).toSorted((left, right) =>
    left.localeCompare(right),
  );
  for (const name of names) {
    console.log(`${METRIC_INDENT}${name}: ${run.metrics[name]}`);
  }
};

/**
@param {Comparison} comparison
@returns {void}
*/
const printComparisonMetrics = function printComparisonMetrics(comparison) {
  for (const [name, entry] of Object.entries(comparison.metrics)) {
    console.log(comparisonRow(name, entry));
  }
  if (comparison.missing.react.length > 0) {
    console.log(`  missing from react: ${comparison.missing.react.join(", ")}`);
  }
  if (comparison.missing.solid.length > 0) {
    console.log(`  missing from solid: ${comparison.missing.solid.join(", ")}`);
  }
};

/**
@param {{ readonly mode: ModeName, readonly runs: RunTree, readonly size: number, readonly uiNames: readonly UiName[] }} options
@returns {void}
*/
const printSectionProblems = function printSectionProblems({
  mode,
  runs,
  size,
  uiNames,
}) {
  const key = String(size);
  for (const ui of uiNames) {
    printRunProblems(ui, runs[ui]?.[mode]?.[key]);
  }
};

/**
@param {{ readonly comparison: Comparison | undefined, readonly mode: ModeName, readonly runs: RunTree, readonly size: number, readonly uiNames: readonly UiName[] }} options
@returns {void}
*/
const printComparisonBody = function printComparisonBody({
  comparison,
  mode,
  runs,
  size,
  uiNames,
}) {
  if (comparison !== undefined) {
    printComparisonMetrics(comparison);
    return;
  }
  const key = String(size);
  for (const ui of uiNames) {
    const run = runs[ui]?.[mode]?.[key];
    if (run !== undefined) {
      printSingleRun(ui, run);
    }
  }
};

/**
@param {{ readonly comparison: Comparison | undefined, readonly mode: ModeName, readonly runs: RunTree, readonly size: number, readonly uiNames: readonly UiName[] }} options
@returns {void}
*/
const printComparisonSection = function printComparisonSection(options) {
  console.log(`\nMode ${options.mode} fixture ${options.size}`);
  printSectionProblems(options);
  printComparisonBody(options);
};

/**
@param {{ readonly comparisons: ComparisonTree, readonly modeNames: readonly ModeName[], readonly runs: RunTree, readonly sizes: readonly number[], readonly uiNames: readonly UiName[] }} options
@returns {void}
*/
const printComparisons = function printComparisons({
  comparisons,
  modeNames,
  runs,
  sizes,
  uiNames,
}) {
  for (const mode of modeNames) {
    for (const size of sizes) {
      printComparisonSection({
        comparison: comparisons[mode]?.[String(size)],
        mode,
        runs,
        size,
        uiNames,
      });
    }
  }
};

const runnerOutputModule = {
  printComparisons,
  printReports,
};

export default runnerOutputModule;
