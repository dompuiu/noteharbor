// Measure the showcase gallery and warm the Vite module graph before runs.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines -- Showcase measurement phases stay together. */
/* eslint-disable eslint/max-lines-per-function -- Showcase steps keep browser actions and metric names together. */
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
    SHOWCASE_CELL_SELECTOR,
    SHOWCASE_DRAG_OVER_STEPS,
    SHOWCASE_SCROLL_DURATION_MS,
    SHOWCASE_SCROLL_SELECTOR,
    SHOWCASE_SCROLL_STEP_PX,
    SHOWCASE_VIRTUAL_GRID_SELECTOR,
  } = measureConstantsModule,
  {
    clearCommits,
    createContext,
    createMeasuredPage,
    ignoreFailure,
    parkMouse,
    readCommits,
    readHeap,
    readResourceTransferKb,
    settleQuiet,
  } = measureBrowserModule,
  {
    endShowcaseDragInPage,
    moveShowcaseDragOverInPage,
    startShowcaseDragInPage,
    waitForShowcaseCardsInPage,
    waitForShowcaseImagesInPage,
  } = measurePageInteractionsModule,
  { waitForTableReady } = measureLoadModule,
  { commitSummary, lastLcp, longTaskSummary, ttiAt } = measureTimingModule,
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
      virtualSelector: SHOWCASE_VIRTUAL_GRID_SELECTOR,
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
  await page.goto(
    `${baseUrl}/portfolio/showcases/${plan.showcase.id}/view?perf`,
    {
      timeout: READY_TIMEOUT_MS,
      waitUntil: "domcontentloaded",
    },
  );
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
@param {{ readonly dragOver: { readonly commitCount: number, readonly maxMs: number, readonly renderedCards: number }, readonly heap: import("./measure-types.js").HeapSample, readonly imageCount: number, readonly performanceState: PerfState, readonly readyAt: number, readonly renderedCards: number, readonly resourceTransferKb: number, readonly scroll: import("./measure-types.js").ScrollSummary }} input
@returns {Record<string, number>}
*/
const showcaseMetrics = function showcaseMetrics({
  dragOver,
  heap,
  imageCount,
  performanceState,
  readyAt,
  renderedCards,
  resourceTransferKb,
  scroll,
}) {
  return {
    showcaseAttachedDomElements: heap.attachedElements,
    showcaseCdpNodes: heap.cdpNodes,
    showcaseDragOverCommitCount: dragOver.commitCount,
    showcaseDragOverCommitMaxMs: dragOver.maxMs,
    showcaseDragOverRenderedCards: dragOver.renderedCards,
    showcaseHarnessHeapMb: heap.harnessHeapMb,
    showcaseImageRequests: imageCount,
    showcaseRenderedCards: renderedCards,
    showcaseResourceTransferKb: resourceTransferKb,
    showcaseRetainedHeapMb: heap.retainedHeapMb,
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
@param {Page} page
@returns {Promise<{ readonly commitCount: number, readonly maxMs: number, readonly renderedCards: number }>}
*/
const measureShowcaseDragOver = async function measureShowcaseDragOver(page) {
  await page.evaluate(startShowcaseDragInPage, SHOWCASE_CELL_SELECTOR);
  await clearCommits(page);
  await page.evaluate(moveShowcaseDragOverInPage, {
    cellSelector: SHOWCASE_CELL_SELECTOR,
    steps: SHOWCASE_DRAG_OVER_STEPS,
  });
  const commits = await readCommits(page);
  await page.evaluate(endShowcaseDragInPage, SHOWCASE_CELL_SELECTOR);
  let renderedCards = 0;
  for (const commit of commits) {
    renderedCards = Math.max(renderedCards, commit.rows);
  }
  return {
    commitCount: commits.length,
    maxMs: commitSummary(commits).maxMs,
    renderedCards,
  };
};

/**
@param {{ readonly baseUrl: string, readonly measured: import("./measure-types.js").MeasuredPage, readonly plan: FixturePlan }} options
@returns {Promise<{ readonly heap: import("./measure-types.js").HeapSample, readonly imageCount: number, readonly performanceState: PerfState, readonly readyAt: number, readonly page: Page, readonly resourceTransferKb: number }>}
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
  const resourceTransferKb = await readResourceTransferKb(page),
    heap = await readHeap(measured.cdp, page),
    imageCount = measured.imageRequests.length;
  measured.imageRequests.length = 0;
  return {
    heap,
    imageCount,
    page,
    performanceState,
    readyAt,
    resourceTransferKb,
  };
};

/**
@param {{ readonly baseUrl: string, readonly measured: import("./measure-types.js").MeasuredPage, readonly plan: FixturePlan }} options
@returns {Promise<Record<string, number>>}
*/
const measureShowcaseOnPage = async function measureShowcaseOnPage(options) {
  const {
    heap,
    imageCount,
    page,
    performanceState,
    readyAt,
    resourceTransferKb,
  } = await loadShowcasePage(options);
  const renderedCards = await page.locator(SHOWCASE_CARD_SELECTOR).count();
  const dragOver = await measureShowcaseDragOver(page);
  const scroll = await measureShowcaseScroll(page);
  return showcaseMetrics({
    dragOver,
    heap,
    imageCount,
    performanceState,
    readyAt,
    renderedCards,
    resourceTransferKb,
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
@param {Page} page
@param {boolean} shouldWaitForOverlay
@returns {Promise<void>}
*/
const waitForWarmupOverlay = async function waitForWarmupOverlay(
  page,
  shouldWaitForOverlay,
) {
  if (!shouldWaitForOverlay) {
    return;
  }
  await page.waitForSelector(".table-perf-overlay", {
    timeout: READY_TIMEOUT_MS,
  });
};

/**
@param {{ readonly browser: Browser, readonly baseUrl: string, readonly plan: FixturePlan, readonly shouldWaitForOverlay: boolean }} options
@returns {Promise<void>}
*/
const warmupApp = async function warmupApp({
  browser,
  baseUrl,
  plan,
  shouldWaitForOverlay,
}) {
  const context = await createContext(browser);
  try {
    const measured = await createMeasuredPage(context, 1),
      { page } = measured;
    await page.goto(
      `${baseUrl}/catalog/collections/${plan.primaryCollectionId}/view?perf`,
      { timeout: READY_TIMEOUT_MS, waitUntil: "domcontentloaded" },
    );
    await waitForTableReady(page, plan.primaryNoteCount);
    await waitForWarmupOverlay(page, shouldWaitForOverlay);
  } finally {
    await context.close();
  }
};

const measureShowcaseModule = {
  measureShowcasePhase,
  warmupApp,
};

export default measureShowcaseModule;
