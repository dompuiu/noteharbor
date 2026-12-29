// Capture measurement phases independently so one failure does not hide
// The metrics from the remaining phases.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/** @typedef {import("./metrics.js").MetricRecord} MetricRecord */
/** @typedef {import("./runner-types.js").PhaseResult} PhaseResult */

const INTERACTION_PHASE_NAMES = [
    "selection",
    "cursor",
    "hover",
    "drag",
    "scroll",
    "slideshow",
  ],
  TABLE_PHASE_NAMES = ["initial-load", "filter", ...INTERACTION_PHASE_NAMES],
  ALL_PHASE_NAMES = [...TABLE_PHASE_NAMES, "showcase"];

/**
@param {unknown} error
@returns {string}
*/
const errorText = function errorText(error) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
};

/**
@param {string} name
@param {MetricRecord} metrics
@returns {PhaseResult}
*/
const phaseResult = function phaseResult(name, metrics) {
  if (Object.keys(metrics).length === 0) {
    return { error: "phase produced no metrics", name };
  }
  return { metrics, name };
};

/**
@param {string} name
@param {() => Promise<MetricRecord>} action
@returns {Promise<PhaseResult>}
*/
const capturePhase = async function capturePhase(name, action) {
  try {
    const metrics = await action();
    return phaseResult(name, metrics);
  } catch (error) {
    return { error: errorText(error), name };
  }
};

/**
@param {readonly string[]} names
@param {unknown} error
@returns {readonly PhaseResult[]}
*/
const failedPhases = function failedPhases(names, error) {
  const message = errorText(error);
  return names.map((name) => ({ error: message, name }));
};

/**
@param {readonly PhaseResult[]} phases
@returns {MetricRecord}
*/
const mergePhaseMetrics = function mergePhaseMetrics(phases) {
  /** @type {Record<string, number>} */
  const metrics = {};
  for (const phase of phases) {
    if (phase.metrics !== undefined) {
      for (const [name, value] of Object.entries(phase.metrics)) {
        if (Object.hasOwn(metrics, name)) {
          throw new Error(`duplicate metric "${name}"`);
        }
        metrics[name] = value;
      }
    }
  }
  return metrics;
};

const measurePhasesModule = {
  ALL_PHASE_NAMES,
  INTERACTION_PHASE_NAMES,
  TABLE_PHASE_NAMES,
  capturePhase,
  errorText,
  failedPhases,
  mergePhaseMetrics,
};

export default measurePhasesModule;
