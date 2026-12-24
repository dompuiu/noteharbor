// Summarize long tasks, React commits and paint timing for the measurements.

/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import metricsModule from "./metrics.js";

/** @typedef {import("./measure-types.js").CommitSample} CommitSample */
/** @typedef {import("./measure-types.js").LongTaskEntry} LongTaskEntry */
/** @typedef {import("./measure-types.js").PaintEntry} PaintEntry */
/** @typedef {import("./measure-types.js").PerfState} PerfState */

const { describeDurations, roundTo, sumNumbers } = metricsModule,
  LCP_FALLBACK = 0;

/**
@param {readonly LongTaskEntry[]} longTasks
@returns {number}
*/
const lastLongTaskEnd = function lastLongTaskEnd(longTasks) {
  let latest = 0;
  for (const task of longTasks) {
    latest = Math.max(latest, task.startTime + task.duration);
  }
  return latest;
};

/**
@param {number} readyAt
@param {{ readonly fcp: number, readonly longTasks: readonly LongTaskEntry[] }} performanceState
@returns {number}
*/
const ttiAt = function ttiAt(readyAt, performanceState) {
  return roundTo(
    Math.max(
      readyAt,
      lastLongTaskEnd(performanceState.longTasks),
      performanceState.fcp,
    ),
    2,
  );
};

/**
@param {readonly LongTaskEntry[]} longTasks
@returns {{ readonly count: number, readonly maxMs: number, readonly totalMs: number }}
*/
const longTaskSummary = function longTaskSummary(longTasks) {
  return {
    count: longTasks.length,
    maxMs: roundTo(Math.max(0, ...longTasks.map((task) => task.duration)), 2),
    totalMs: roundTo(sumNumbers(longTasks.map((task) => task.duration)), 2),
  };
};

/**
@param {readonly PaintEntry[]} entries
@returns {number}
*/
const lastLcp = function lastLcp(entries) {
  return entries.at(-1)?.startTime ?? LCP_FALLBACK;
};

/**
@param {readonly CommitSample[]} samples
@returns {{ readonly count: number, readonly maxMs: number, readonly p95Ms: number, readonly rowsMax: number, readonly totalMs: number }}
*/
const commitSummary = function commitSummary(samples) {
  const durations = samples.map((sample) => sample.duration),
    summary = describeDurations(durations);
  return {
    count: summary.count,
    maxMs: summary.maxMs,
    p95Ms: summary.p95Ms,
    rowsMax: Math.max(0, ...samples.map((sample) => sample.rows)),
    totalMs: summary.totalMs,
  };
};

const measureTimingModule = {
  commitSummary,
  lastLcp,
  longTaskSummary,
  ttiAt,
};

export default measureTimingModule;
