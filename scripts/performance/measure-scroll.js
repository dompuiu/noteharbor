// Measure animation frames while a page container scrolls continuously.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import measureConstantsModule from "./measure-constants.js";
import measurePageLifecycleModule from "./measure-page-lifecycle.js";
import metricsModule from "./metrics.js";

/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./measure-types.js").ScrollRaw} ScrollRaw */
/** @typedef {import("./measure-types.js").ScrollSummary} ScrollSummary */

const { DROP_DECIMALS, FRAME_MS, PERCENT_MS, P95_QUANTILE } =
    measureConstantsModule,
  { collectScrollRawInPage, scrollLongListInPage } = measurePageLifecycleModule,
  { percentile, roundTo } = metricsModule;

/**
@param {readonly number[]} intervals
@returns {{ readonly droppedFrameRatio: number, readonly frames: number }}
*/
const scrollRates = function scrollRates(intervals) {
  // Count missed frames by magnitude. An interval spanning N frame slots
  // Missed N-1 frames, so a steady stream of slightly slow frames scores
  // Better than bursty streams with the same count of slow intervals but
  // Longer stalls. The ratio is dropped frames over expected frame slots.
  let droppedFrames = 0,
    expectedFrames = 0;
  for (const interval of intervals) {
    const spans = Math.max(1, Math.round(interval / FRAME_MS));
    droppedFrames += spans - 1;
    expectedFrames += spans;
  }
  let droppedFrameRatio = 0;
  if (expectedFrames !== 0) {
    droppedFrameRatio = roundTo(droppedFrames / expectedFrames, DROP_DECIMALS);
  }
  return { droppedFrameRatio, frames: intervals.length };
};

/**
@param {ScrollRaw} raw
@returns {ScrollSummary}
*/
const summarizeScroll = function summarizeScroll(raw) {
  const rates = scrollRates(raw.intervals),
    { elapsedMs } = raw,
    { frames } = rates;
  let fps = 0;
  if (elapsedMs > 0 && frames > 0) {
    fps = (frames * PERCENT_MS) / elapsedMs;
  }
  return {
    droppedFrameRatio: rates.droppedFrameRatio,
    fps: roundTo(fps, 1),
    frameP95Ms: roundTo(percentile(raw.intervals, P95_QUANTILE), 2),
    frames,
  };
};

/**
@param {{ readonly durationMs: number, readonly page: Page, readonly selector: string, readonly step: number }} options
@returns {Promise<ScrollSummary>}
*/
const measureScroll = async function measureScroll({
  durationMs,
  page,
  selector,
  step,
}) {
  const raw = await page.evaluate(collectScrollRawInPage, {
    duration: durationMs,
    scrollSelector: selector,
    step,
  });
  return summarizeScroll(raw);
};

/**
@param {{ readonly page: Page, readonly selector: string, readonly steps: number }} options
@returns {Promise<void>}
*/
const scrollLongList = async function scrollLongList({
  page,
  selector,
  steps,
}) {
  await page.evaluate(scrollLongListInPage, { selector, steps });
};

const measureScrollModule = {
  measureScroll,
  scrollLongList,
  summarizeScroll,
};

export default measureScrollModule;
