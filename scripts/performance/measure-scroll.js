// Measure animation frames while a page container scrolls continuously.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
import measureConstantsModule from "./measure-constants.js";
import measurePageLifecycleModule from "./measure-page-lifecycle.js";
import metricsModule from "./metrics.js";

/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./measure-types.js").ScrollRaw} ScrollRaw */
/** @typedef {import("./measure-types.js").ScrollSummary} ScrollSummary */

const { DROP_DECIMALS, PERCENT_MS, P95_QUANTILE, SLOW_FRAME_MS } =
    measureConstantsModule,
  { collectScrollRawInPage, scrollLongListInPage } = measurePageLifecycleModule,
  { percentile, roundTo } = metricsModule;

/**
@param {readonly number[]} intervals
@returns {{ readonly droppedFrameRatio: number, readonly frames: number }}
*/
const scrollRates = function scrollRates(intervals) {
  const frames = intervals.length,
    slowFrames = intervals.filter(
      (interval) => interval > SLOW_FRAME_MS,
    ).length;
  let droppedFrameRatio = 0;
  if (frames !== 0) {
    droppedFrameRatio = roundTo(slowFrames / frames, DROP_DECIMALS);
  }
  return { droppedFrameRatio, frames };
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
};

export default measureScrollModule;
