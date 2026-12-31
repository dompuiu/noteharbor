// Measure slideshow navigation steps on the warm table page.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Slideshow measurement lists independent steps. */
/* eslint-disable eslint/max-lines-per-function -- Slide step measures key timing, wait, and image requests together. */
import measureBrowserModule from "./measure-browser.js";
import measureConstantsModule from "./measure-constants.js";
import measurePageInteractionsModule from "./measure-page-interactions.js";
import measurePageLifecycleModule from "./measure-page-lifecycle.js";
import measureTimingModule from "./measure-timing.js";
import metricsModule from "./metrics.js";
import processChildrenModule from "./process-children.js";
import runSequentially from "./sequential.js";

/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */

const {
    ACTION_TIMEOUT_MS,
    KEY_WAIT_TIMEOUT_MS,
    QUIET_POLL_MS,
    SLIDESHOW_SETTLE_MS,
    SLIDESHOW_STEPS,
    TABLE_ROW_SELECTOR,
  } = measureConstantsModule,
  { clearCommits, parkMouse, readCommits, resetPerformanceState } =
    measureBrowserModule,
  { resetTableScrollInPage } = measurePageInteractionsModule,
  {
    hasSlideTimingEventInPage,
    installSlideTimingInPage,
    readCurrentSlideImageSourceInPage,
    readFirstSlideTimingDurationInPage,
    resetSlideTimingInPage,
  } = measurePageLifecycleModule,
  { commitSummary } = measureTimingModule,
  { describeDurations } = metricsModule,
  { sleep } = processChildrenModule;

/**
@param {Page} page
@returns {Promise<void>}
*/
const openSlideshow = async function openSlideshow(page) {
  await page.locator(TABLE_ROW_SELECTOR).first().click({
    timeout: ACTION_TIMEOUT_MS,
  });
  await page.waitForSelector(".slideshow-screen", {
    timeout: ACTION_TIMEOUT_MS,
  });
  await sleep(SLIDESHOW_SETTLE_MS);
};

/**
@param {Page} page
@param {MeasuredPage} measured
@param {{ readonly durations: number[], readonly requests: number[] }} counters
@returns {Promise<void>}
*/
const measureSlideshowStep = async function measureSlideshowStep(
  page,
  measured,
  counters,
) {
  measured.imageRequests.length = 0;
  await page.evaluate(resetSlideTimingInPage);
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(hasSlideTimingEventInPage, undefined, {
    polling: "raf",
    timeout: KEY_WAIT_TIMEOUT_MS,
  });
  counters.durations.push(
    await page.evaluate(readFirstSlideTimingDurationInPage),
  );
  await sleep(SLIDESHOW_SETTLE_MS);
  // Count only requests for the slide this step displays. Neighbour
  // Preloads fire during the settle to warm the next step. They are
  // Speculative work, not a second fetch of the current slide.
  const currentSource = await page.evaluate(readCurrentSlideImageSourceInPage);
  let stepRequests = measured.imageRequests.length;
  if (currentSource !== "") {
    stepRequests = measured.imageRequests.filter(
      (url) => url === currentSource,
    ).length;
  }
  counters.requests.push(stepRequests);
};

/**
@param {Page} page
@param {MeasuredPage} measured
@returns {Promise<{ readonly durations: readonly number[], readonly requests: readonly number[] }>}
*/
const measureSlideshowSteps = async function measureSlideshowSteps(
  page,
  measured,
) {
  const counters = { durations: [], requests: [] };
  await runSequentially(
    Array.from({ length: SLIDESHOW_STEPS }, (_unused, index) => index),
    async () => {
      await measureSlideshowStep(page, measured, counters);
    },
  );
  return counters;
};

/**
@param {Page} page
@param {MeasuredPage} measured
@returns {Promise<Record<string, number>>}
*/
const measureSlideshow = async function measureSlideshow(page, measured) {
  await page.evaluate(resetTableScrollInPage);
  await sleep(QUIET_POLL_MS * 2);
  await parkMouse(page);
  await resetPerformanceState(page);
  await clearCommits(page);
  await page.evaluate(installSlideTimingInPage);
  await openSlideshow(page);
  const { durations, requests } = await measureSlideshowSteps(page, measured),
    commits = await readCommits(page),
    durationStats = describeDurations(durations);
  return {
    slideshowCommitMaxMs: commitSummary(commits).maxMs,
    slideshowStepImageRequestsMax: Math.max(0, ...requests),
    slideshowStepMaxMs: durationStats.maxMs,
    slideshowStepP95Ms: durationStats.p95Ms,
  };
};

const measureSlideshowModule = {
  measureSlideshow,
};

export default measureSlideshowModule;
