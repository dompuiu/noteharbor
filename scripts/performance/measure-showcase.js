// Measure the showcase gallery and warm the Vite module graph before runs.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Showcase phases list independent steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser handles close in finally blocks. */
import measureBrowserModule from "./measure-browser.js";
import measureConstantsModule from "./measure-constants.js";
import measureLoadModule from "./measure-load.js";
import measurePageInteractionsModule from "./measure-page-interactions.js";
import measureScrollModule from "./measure-scroll.js";
import measureTimingModule from "./measure-timing.js";
import metricsModule from "./metrics.js";

/** @typedef {import("./measure-types.js").Browser} Browser */
/** @typedef {import("./measure-types.js").FixturePlan} FixturePlan */
/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./measure-types.js").PerfState} PerfState */

const {
    IMAGE_SETTLE_TIMEOUT_MS,
    READY_TIMEOUT_MS,
    SHOWCASE_CARD_SELECTOR,
    SHOWCASE_SCROLL_DURATION_MS,
    SHOWCASE_SCROLL_SELECTOR,
    SHOWCASE_SCROLL_STEP_PX,
  } = measureConstantsModule,
  {
    createContext,
    createMeasuredPage,
    ignoreFailure,
    parkMouse,
    readHeap,
    settleQuiet,
  } = measureBrowserModule,
  { waitForShowcaseCardsInPage, waitForShowcaseImagesInPage } =
    measurePageInteractionsModule,
  { waitForTableReady } = measureLoadModule,
  { lastLcp, longTaskSummary, ttiAt } = measureTimingModule,
  { measureScroll } = measureScrollModule,
  { roundTo } = metricsModule;

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<number>}
*/
const waitForShowcaseCards = async function waitForShowcaseCards(page, plan) {
  const handle = await page.waitForFunction(
    waitForShowcaseCardsInPage,
    {
      expected: plan.showcaseCards,
      selector: SHOWCASE_CARD_SELECTOR,
    },
    { polling: "raf", timeout: READY_TIMEOUT_MS },
  );
  return Number(await handle.jsonValue());
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const waitForShowcaseImages = async function waitForShowcaseImages(page) {
  await ignoreFailure(
    page.waitForFunction(waitForShowcaseImagesInPage, SHOWCASE_CARD_SELECTOR, {
      timeout: IMAGE_SETTLE_TIMEOUT_MS,
    }),
  );
};

/**
@param {{ readonly baseUrl: string, readonly page: Page, readonly plan: FixturePlan }} options
@returns {Promise<{ readonly performanceState: PerfState, readonly readyAt: number }>}
*/
const loadShowcase = async function loadShowcase({ baseUrl, page, plan }) {
  await page.goto(`${baseUrl}/portfolio/showcases/${plan.showcase.id}/view`, {
    timeout: READY_TIMEOUT_MS,
    waitUntil: "domcontentloaded",
  });
  const readyAt = await waitForShowcaseCards(page, plan);
  await waitForShowcaseImages(page);
  const performanceState = await settleQuiet(page);
  await parkMouse(page);
  return { performanceState, readyAt };
};

/**
@param {{ readonly performanceState: PerfState, readonly readyAt: number, readonly scroll: import("./measure-types.js").ScrollSummary }} input
@returns {Record<string, number>}
*/
const showcaseTimingMetrics = function showcaseTimingMetrics({
  performanceState,
  readyAt,
  scroll,
}) {
  const longTasks = longTaskSummary(performanceState.longTasks);
  return {
    showcaseLcpMs: roundTo(lastLcp(performanceState.lcp), 2),
    showcaseLongTaskCount: longTasks.count,
    showcaseLongTaskMaxMs: longTasks.maxMs,
    showcaseLongTaskTotalMs: longTasks.totalMs,
    showcaseReadyMs: roundTo(readyAt, 2),
    showcaseScrollDroppedFrameRatio: scroll.droppedFrameRatio,
    showcaseScrollFps: scroll.fps,
    showcaseScrollFrameP95Ms: scroll.frameP95Ms,
    showcaseTtiMs: ttiAt(readyAt, performanceState),
  };
};

/**
@param {{ readonly heap: { readonly domNodes: number, readonly jsHeapUsedMb: number }, readonly imageCount: number, readonly performanceState: PerfState, readonly readyAt: number, readonly scroll: import("./measure-types.js").ScrollSummary }} input
@returns {Record<string, number>}
*/
const showcaseMetrics = function showcaseMetrics({
  heap,
  imageCount,
  performanceState,
  readyAt,
  scroll,
}) {
  return {
    showcaseDomNodes: heap.domNodes,
    showcaseImageRequests: imageCount,
    showcaseJsHeapMb: heap.jsHeapUsedMb,
    ...showcaseTimingMetrics({ performanceState, readyAt, scroll }),
  };
};

/**
@param {Page} page
@returns {Promise<import("./measure-types.js").ScrollSummary>}
*/
const measureShowcaseScroll = async function measureShowcaseScroll(page) {
  return measureScroll({
    durationMs: SHOWCASE_SCROLL_DURATION_MS,
    page,
    selector: SHOWCASE_SCROLL_SELECTOR,
    step: SHOWCASE_SCROLL_STEP_PX,
  });
};

/**
@param {{ readonly baseUrl: string, readonly measured: import("./measure-types.js").MeasuredPage, readonly plan: FixturePlan }} options
@returns {Promise<{ readonly heap: { readonly domNodes: number, readonly jsHeapUsedMb: number }, readonly imageCount: number, readonly performanceState: PerfState, readonly readyAt: number, readonly page: Page }>}
*/
const loadShowcasePage = async function loadShowcasePage({
  baseUrl,
  measured,
  plan,
}) {
  const { page } = measured;
  const { performanceState, readyAt } = await loadShowcase({
    baseUrl,
    page,
    plan,
  });
  const heap = await readHeap(measured.cdp),
    imageCount = measured.imageRequests.length;
  measured.imageRequests.length = 0;
  return { heap, imageCount, page, performanceState, readyAt };
};

/**
@param {{ readonly baseUrl: string, readonly measured: import("./measure-types.js").MeasuredPage, readonly plan: FixturePlan }} options
@returns {Promise<Record<string, number>>}
*/
const measureShowcaseOnPage = async function measureShowcaseOnPage(options) {
  const { heap, imageCount, page, performanceState, readyAt } =
    await loadShowcasePage(options);
  const scroll = await measureShowcaseScroll(page);
  return showcaseMetrics({
    heap,
    imageCount,
    performanceState,
    readyAt,
    scroll,
  });
};

/**
@param {import("./measure-types.js").FixtureMeasureOptions} options
@returns {Promise<Record<string, number>>}
*/
const measureShowcasePhase = async function measureShowcasePhase({
  baseUrl,
  browser,
  plan,
  throttleRate,
}) {
  const context = await createContext(browser);
  try {
    const measured = await createMeasuredPage(context, throttleRate);
    return await measureShowcaseOnPage({ baseUrl, measured, plan });
  } finally {
    await context.close();
  }
};

/**
@param {Browser} browser
@param {string} baseUrl
@param {FixturePlan} plan
@returns {Promise<void>}
*/
const warmupApp = async function warmupApp(browser, baseUrl, plan) {
  const context = await createContext(browser);
  try {
    const measured = await createMeasuredPage(context, 1),
      { page } = measured;
    await page.goto(
      `${baseUrl}/catalog/collections/${plan.primaryCollectionId}/view?perf`,
      { timeout: READY_TIMEOUT_MS, waitUntil: "domcontentloaded" },
    );
    await waitForTableReady(page, plan.primaryNoteCount);
    await page.waitForSelector(".table-perf-overlay", {
      timeout: READY_TIMEOUT_MS,
    });
  } finally {
    await context.close();
  }
};

const measureShowcaseModule = {
  measureShowcasePhase,
  warmupApp,
};

export default measureShowcaseModule;
