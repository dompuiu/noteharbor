// Compare React and Solid benchmark runs and collect harness failures.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines -- Comparison validation and serialization stay together. */
/* eslint-disable eslint/max-lines-per-function -- Paired comparison helpers stay together. */
/* eslint-disable typescript/prefer-readonly-parameter-types -- Comparison records are passed through read-only views. */
/* eslint-disable eslint/max-statements -- Comparison aggregation lists independent cases. */
import budgetsModule from "./budgets.js";
import measurePhasesModule from "./measure-phases.js";
import metricsModule from "./metrics.js";

/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./runner-types.js").Comparison} Comparison */
/** @typedef {import("./runner-types.js").ComparisonArtifact} ComparisonArtifact */
/** @typedef {import("./runner-types.js").ComparisonMetric} ComparisonMetric */
/** @typedef {import("./runner-types.js").ComparisonTree} ComparisonTree */
/** @typedef {import("./runner-types.js").ModeName} ModeName */
/** @typedef {import("./runner-types.js").PhaseStatus} PhaseStatus */
/** @typedef {import("./runner-types.js").RunResult} RunResult */
/** @typedef {import("./runner-types.js").RunTree} RunTree */
/** @typedef {import("./runner-types.js").UiName} UiName */
/** @typedef {{ readonly entry: ComparisonMetric | undefined, readonly missing: "react" | "solid" | undefined }} MetricComparison */
/** @typedef {{ readonly comparisons: ComparisonTree, readonly failures: readonly string[], readonly runs: RunTree }} BuiltComparison */
/** @typedef {{ readonly modeNames: readonly ModeName[], readonly runs: RunTree, readonly sizes: readonly number[], readonly uiNames: readonly UiName[] }} ComparisonInput */
/** @typedef {{ readonly environment: Readonly<Record<string, unknown>> } & ComparisonInput} ArtifactInput */
/** @typedef {{ readonly comparisons: ComparisonTree } & ComparisonInput} FailureInput */

const { ALL_PHASE_NAMES } = measurePhasesModule,
  { COMPARISON_TOLERANCE_RATIO, isDiagnosticMetric, metricDirection } =
    budgetsModule,
  { computeDelta, median, metricOutcome, roundTo } = metricsModule,
  MISSING_REACT = "react",
  MISSING_SOLID = "solid",
  PERCENT_SCALE = 100,
  TOLERANCE_PERCENT = COMPARISON_TOLERANCE_RATIO * PERCENT_SCALE,
  ROUND_DIGITS = 2;

/**
@param {MetricRecord} reactMetrics
@param {MetricRecord} solidMetrics
@returns {readonly string[]}
*/
const metricNames = function metricNames(reactMetrics, solidMetrics) {
  const merged = { ...reactMetrics, ...solidMetrics };
  return Object.keys(merged)
    .filter((name) => !isDiagnosticMetric(name))
    .toSorted((left, right) => left.localeCompare(right));
};

/**
@param {string} name
@param {unknown} reactValue
@param {unknown} solidValue
@returns {MetricComparison}
*/
const compareMetric = function compareMetric(name, reactValue, solidValue) {
  if (typeof reactValue === "number" && typeof solidValue === "number") {
    return {
      entry: {
        delta: computeDelta(solidValue, reactValue),
        outcome: metricOutcome(reactValue, solidValue, {
          direction: metricDirection(name),
          tolerance: COMPARISON_TOLERANCE_RATIO,
        }),
        react: reactValue,
        solid: solidValue,
      },
      missing: void 0,
    };
  }
  if (typeof reactValue === "number") {
    return { entry: void 0, missing: MISSING_SOLID };
  }
  return { entry: void 0, missing: MISSING_REACT };
};

/**
@param {MetricRecord} reactMetrics
@param {MetricRecord} solidMetrics
@returns {Comparison}
*/
const buildComparison = function buildComparison(reactMetrics, solidMetrics) {
  const /** @type {Record<string, ComparisonMetric>} */
    metrics = {},
    /** @type {string[]} */
    missingReact = [],
    /** @type {string[]} */
    missingSolid = [];
  for (const name of metricNames(reactMetrics, solidMetrics)) {
    const result = compareMetric(name, reactMetrics[name], solidMetrics[name]);
    if (result.entry !== undefined) {
      metrics[name] = result.entry;
    } else if (result.missing === MISSING_REACT) {
      missingReact.push(name);
    } else {
      missingSolid.push(name);
    }
  }
  return {
    metrics,
    missing: { react: missingReact, solid: missingSolid },
  };
};

/**
@param {readonly RunResult[]} samples
@returns {readonly PhaseStatus[]}
*/
const aggregatePhases = function aggregatePhases(samples) {
  const names = new Set(ALL_PHASE_NAMES);
  for (const sample of samples) {
    for (const phase of sample.phases) {
      names.add(phase.name);
    }
  }
  /** @type {PhaseStatus[]} */
  const phases = [];
  for (const name of names) {
    const problems = [];
    for (const [index, sample] of samples.entries()) {
      const phase = sample.phases.find((entry) => entry.name === name);
      if (phase === undefined) {
        problems.push(`missing in run ${String(index + 1)}`);
      } else if (phase.error !== undefined) {
        problems.push(`run ${String(index + 1)}: ${phase.error}`);
      }
    }
    if (problems.length > 0) {
      phases.push({ error: problems.join("; "), name });
    } else {
      phases.push({ name });
    }
  }
  return phases;
};

/**
@param {readonly RunResult[]} samples
@returns {{ readonly errors: readonly string[], readonly metrics: MetricRecord }}
*/
const aggregateMetrics = function aggregateMetrics(samples) {
  /** @type {Set<string>} */
  const nameSet = new Set();
  for (const sample of samples) {
    for (const name of Object.keys(sample.metrics)) {
      nameSet.add(name);
    }
  }
  const names = [...nameSet].toSorted((left, right) =>
    left.localeCompare(right),
  );
  /** @type {Record<string, number>} */
  const metrics = {},
    /** @type {string[]} */
    errors = [];
  for (const name of names) {
    /** @type {number[]} */
    const values = [],
      /** @type {number[]} */
      missingRuns = [];
    for (const [index, sample] of samples.entries()) {
      const value = sample.metrics[name];
      if (typeof value === "number") {
        values.push(value);
      } else {
        missingRuns.push(index + 1);
      }
    }
    if (missingRuns.length > 0) {
      errors.push(
        `metric ${name} missing in run ${missingRuns.map(String).join(", ")}`,
      );
    } else {
      metrics[name] = roundTo(median(values), ROUND_DIGITS);
    }
  }
  return { errors, metrics };
};

/**
@param {readonly RunResult[]} samples
@returns {RunResult}
*/
const aggregateRuns = function aggregateRuns(samples) {
  if (samples.length === 0) {
    return { error: "no comparison runs", metrics: {}, phases: [] };
  }
  const metrics = aggregateMetrics(samples),
    /** @type {string[]} */
    errors = [],
    phases = aggregatePhases(samples),
    base = { metrics: metrics.metrics, phases };
  for (const [index, sample] of samples.entries()) {
    if (sample.error !== undefined) {
      errors.push(`run ${String(index + 1)}: ${sample.error}`);
    }
  }
  for (const error of metrics.errors) {
    errors.push(error);
  }
  if (errors.length > 0) {
    return { ...base, error: errors.join("; ") };
  }
  return base;
};

/**
@param {readonly UiName[]} uiNames
@returns {boolean}
*/
const hasComparisonPair = function hasComparisonPair(uiNames) {
  return uiNames.includes("react") && uiNames.includes("solid");
};

/**
@param {RunTree} runs
@param {ModeName} mode
@param {number} size
@returns {{ readonly react: RunResult, readonly solid: RunResult } | undefined}
*/
const runPair = function runPair(runs, mode, size) {
  const key = String(size),
    react = runs.react?.[mode]?.[key],
    solid = runs.solid?.[mode]?.[key];
  if (react === undefined || solid === undefined) {
    return void 0;
  }
  return { react, solid };
};

/**
@param {ComparisonInput} options
@returns {ComparisonTree}
*/
const buildComparisons = function buildComparisons({
  modeNames,
  runs,
  sizes,
  uiNames,
}) {
  if (!hasComparisonPair(uiNames)) {
    return {};
  }
  /** @type {Record<string, Record<string, Comparison>>} */
  const comparisons = {};
  for (const mode of modeNames) {
    /** @type {Record<string, Comparison>} */
    const bySize = {};
    for (const size of sizes) {
      const pair = runPair(runs, mode, size);
      if (pair !== undefined) {
        bySize[String(size)] = buildComparison(
          pair.react.metrics,
          pair.solid.metrics,
        );
      }
    }
    if (Object.keys(bySize).length > 0) {
      comparisons[mode] = bySize;
    }
  }
  return comparisons;
};

/**
@param {RunResult} run
@returns {RunResult}
*/
const serializeRun = function serializeRun(run) {
  const phases = run.phases.map((phase) => {
    if (phase.error !== undefined) {
      return { error: phase.error, name: phase.name };
    }
    return { name: phase.name };
  });
  if (run.error === undefined) {
    return { metrics: run.metrics, phases };
  }
  return { error: run.error, metrics: run.metrics, phases };
};

/**
@param {{ readonly mode: ModeName, readonly run: RunResult, readonly size: number, readonly ui: UiName }} input
@returns {readonly string[]}
*/
const validateRun = function validateRun({ mode, run, size, ui }) {
  const prefix = `${ui} ${mode} fixture ${size}`,
    failures = [];
  if (run.error !== undefined) {
    failures.push(`${prefix}: ${run.error}`);
  }
  const phaseNames = new Set(run.phases.map((phase) => phase.name));
  for (const phase of run.phases) {
    if (phase.error !== undefined) {
      failures.push(`${prefix}: phase ${phase.name}: ${phase.error}`);
    }
  }
  for (const name of ALL_PHASE_NAMES) {
    if (!phaseNames.has(name)) {
      failures.push(`${prefix}: missing phase ${name}`);
    }
  }
  if (Object.keys(run.metrics).length === 0) {
    failures.push(`${prefix}: no metrics recorded`);
  }
  return failures;
};

/**
@param {{ readonly comparison: Comparison, readonly mode: ModeName, readonly size: number }} input
@returns {readonly string[]}
*/
const validateComparison = function validateComparison({
  comparison,
  mode,
  size,
}) {
  const failures = [],
    prefix = `${mode} fixture ${size}`;
  for (const name of comparison.missing.react) {
    failures.push(`${prefix}: ${name} missing from react`);
  }
  for (const name of comparison.missing.solid) {
    failures.push(`${prefix}: ${name} missing from solid`);
  }
  for (const [name, entry] of Object.entries(comparison.metrics)) {
    if (entry.outcome === "loss") {
      failures.push(
        `${prefix}: solid ${name} loss: ${entry.solid} vs react ${entry.react} beyond ${String(TOLERANCE_PERCENT)}% tolerance`,
      );
    }
  }
  return failures;
};

/**
@param {{ readonly mode: ModeName, readonly runs: RunTree, readonly size: number, readonly ui: UiName }} options
@returns {readonly string[]}
*/
const validateFixtureRun = function validateFixtureRun({
  mode,
  runs,
  size,
  ui,
}) {
  const run = runs[ui]?.[mode]?.[String(size)];
  if (run === undefined) {
    return [`${ui} ${mode} fixture ${size}: run missing`];
  }
  return validateRun({ mode, run, size, ui });
};

/**
@param {{ readonly comparisons: ComparisonTree, readonly mode: ModeName, readonly size: number }} options
@returns {readonly string[]}
*/
const validateFixtureComparison = function validateFixtureComparison({
  comparisons,
  mode,
  size,
}) {
  const comparison = comparisons[mode]?.[String(size)];
  if (comparison === undefined) {
    return [`${mode} fixture ${size}: comparison missing`];
  }
  return validateComparison({ comparison, mode, size });
};

/**
@param {FailureInput} options
@returns {readonly string[]}
*/
const collectFailures = function collectFailures({
  comparisons,
  modeNames,
  runs,
  sizes,
  uiNames,
}) {
  /** @type {string[]} */
  const failures = [];
  for (const mode of modeNames) {
    for (const size of sizes) {
      for (const ui of uiNames) {
        failures.push(...validateFixtureRun({ mode, runs, size, ui }));
      }
      if (hasComparisonPair(uiNames)) {
        failures.push(
          ...validateFixtureComparison({ comparisons, mode, size }),
        );
      }
    }
  }
  return failures;
};

/**
@param {{ readonly run: RunResult | undefined, readonly target: Record<string, RunResult>, readonly size: number }} options
@returns {void}
*/
const serializeInto = function serializeInto({ run, size, target }) {
  if (run === undefined) {
    return;
  }
  target[String(size)] = serializeRun(run);
};

/**
@param {ComparisonInput} options
@returns {BuiltComparison}
*/
const buildComparisonArtifact = function buildComparisonArtifact({
  modeNames,
  runs,
  sizes,
  uiNames,
}) {
  const comparisons = buildComparisons({ modeNames, runs, sizes, uiNames }),
    failures = collectFailures({
      comparisons,
      modeNames,
      runs,
      sizes,
      uiNames,
    }),
    /** @type {Record<string, Record<string, Record<string, RunResult>>>} */
    serializedRuns = {};
  for (const ui of uiNames) {
    serializedRuns[ui] = {};
    for (const mode of modeNames) {
      serializedRuns[ui][mode] = {};
      for (const size of sizes) {
        serializeInto({
          run: runs[ui]?.[mode]?.[String(size)],
          size,
          target: serializedRuns[ui][mode],
        });
      }
    }
  }
  return { comparisons, failures, runs: serializedRuns };
};

/**
@param {ArtifactInput} options
@returns {ComparisonArtifact}
*/
const comparisonArtifact = function comparisonArtifact(options) {
  const { comparisons, failures, runs } = buildComparisonArtifact(options);
  return { comparisons, environment: options.environment, failures, runs };
};

const runnerComparisonModule = {
  aggregateRuns,
  buildComparison,
  comparisonArtifact,
  serializeRun,
};

export default runnerComparisonModule;
