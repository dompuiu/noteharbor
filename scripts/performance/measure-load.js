// Measure the cold table load and the filter keystroke phase.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines-per-function -- Load steps keep quiet settle and memory reads together. */
/* eslint-disable eslint/max-statements -- Load and filter phases list independent steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser handles close in finally blocks. */
import measureBrowserModule from "./measure-browser.js";
import measureConstantsModule from "./measure-constants.js";
import measurePageLifecycleModule from "./measure-page-lifecycle.js";
import measureTimingModule from "./measure-timing.js";
import metricsModule from "./metrics.js";
import runSequentially from "./sequential.js";

/** @typedef {import("./measure-types.js").FixturePlan} FixturePlan */
/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./measure-types.js").PerfState} PerfState */

const {
    ACTION_TIMEOUT_MS,
    IMAGE_SETTLE_TIMEOUT_MS,
    READY_TIMEOUT_MS,
    TABLE_ROW_SELECTOR,
  } = measureConstantsModule,
  {
    clearCommits,
    ignoreFailure,
    installKeyTiming,
    parkMouse,
    pressAndMeasure,
    readCommits,
    readHeap,
    readPerformanceState,
    readResourceTransferKb,
    resetPerformanceState,
    settleQuiet,
  } = measureBrowserModule,
  { areTableImagesLoadedInPage, waitForTableReadyInPage } =
    measurePageLifecycleModule,
  { commitSummary, lastLcp, longTaskSummary, ttiAt } = measureTimingModule,
  { describeDurations, roundTo } = metricsModule;

/**
@param {Page} page
@param {number} expectedNotes
@returns {Promise<number>}
*/
const waitForTableReady = async function waitForTableReady(
  page,
  expectedNotes,
) {
  const handle = await page.waitForFunction(
    waitForTableReadyInPage,
    expectedNotes,
    { polling: "raf", timeout: READY_TIMEOUT_MS },
  );
  return Number(await handle.jsonValue());
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const waitForTableImages = async function waitForTableImages(page) {
  await ignoreFailure(
    page.waitForFunction(areTableImagesLoadedInPage, undefined, {
      timeout: IMAGE_SETTLE_TIMEOUT_MS,
    }),
  );
};

/**
@param {Page} page
@returns {Promise<number>}
*/
const renderedRowCount = async function renderedRowCount(page) {
  return page.locator(TABLE_ROW_SELECTOR).count();
};

/**
@param {{ readonly heap: import("./measure-types.js").HeapSample, readonly renderedRows: number, readonly resourceTransferKb: number }} input
@returns {Record<string, number>}
*/
const initialResourceMetrics = function initialResourceMetrics({
  heap,
  renderedRows,
  resourceTransferKb,
}) {
  return {
    initialAttachedDomElements: heap.attachedElements,
    initialCdpNodes: heap.cdpNodes,
    initialHarnessHeapMb: heap.harnessHeapMb,
    initialRenderedRows: renderedRows,
    initialResourceTransferKb: resourceTransferKb,
    initialRetainedHeapMb: heap.retainedHeapMb,
  };
};

/**
@param {{ readonly count: number, readonly maxMs: number, readonly totalMs: number }} longTasks
@returns {Record<string, number>}
*/
const initialLongTaskMetrics = function initialLongTaskMetrics(longTasks) {
  return {
    initialLongTaskCount: longTasks.count,
    initialLongTaskMaxMs: longTasks.maxMs,
    initialLongTaskTotalMs: longTasks.totalMs,
  };
};

/**
@param {{ readonly count: number, readonly maxMs: number, readonly p95Ms: number, readonly rowsMax: number, readonly totalMs: number }} stats
@returns {Record<string, number>}
*/
const initialCommitMetrics = function initialCommitMetrics(stats) {
  return {
    initialReactCommitCount: stats.count,
    initialReactCommitMaxMs: stats.maxMs,
    initialReactCommitP95Ms: stats.p95Ms,
    initialReactCommitRowsMax: stats.rowsMax,
    initialReactCommitTotalMs: stats.totalMs,
  };
};

/**
@param {{ readonly commits: readonly import("./measure-types.js").CommitSample[], readonly performanceState: PerfState, readonly readyAt: number }} input
@returns {Record<string, number>}
*/
const initialTimingMetrics = function initialTimingMetrics({
  commits,
  performanceState,
  readyAt,
}) {
  const longTasks = longTaskSummary(performanceState.longTasks),
    stats = commitSummary(commits);
  return {
    ...initialLongTaskMetrics(longTasks),
    ...initialCommitMetrics(stats),
    lcpMs: roundTo(lastLcp(performanceState.lcp), 2),
    tableReadyMs: roundTo(readyAt, 2),
    ttiMs: ttiAt(readyAt, performanceState),
  };
};

/**
@param {{ readonly commits: readonly import("./measure-types.js").CommitSample[], readonly heap: import("./measure-types.js").HeapSample, readonly performanceState: PerfState, readonly readyAt: number, readonly renderedRows: number, readonly resourceTransferKb: number }} input
@returns {Record<string, number>}
*/
const initialLoadMetrics = function initialLoadMetrics({
  commits,
  heap,
  performanceState,
  readyAt,
  renderedRows,
  resourceTransferKb,
}) {
  return {
    ...initialResourceMetrics({ heap, renderedRows, resourceTransferKb }),
    ...initialTimingMetrics({ commits, performanceState, readyAt }),
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@param {string} tableUrl
@returns {Promise<number>}
*/
const openTablePage = async function openTablePage(page, plan, tableUrl) {
  await page.goto(tableUrl, {
    timeout: READY_TIMEOUT_MS,
    waitUntil: "domcontentloaded",
  });
  const readyAt = await waitForTableReady(page, plan.primaryNoteCount);
  await waitForTableImages(page);
  return readyAt;
};

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<Record<string, number>>}
*/
const measureInitialLoad = async function measureInitialLoad({
  measured,
  page,
  plan,
  tableUrl,
}) {
  const readyAt = await openTablePage(page, plan, tableUrl);
  const performanceState = await settleQuiet(page);
  await parkMouse(page);
  const commits = await readCommits(page),
    resourceTransferKb = await readResourceTransferKb(page),
    heap = await readHeap(measured.cdp, page);
  return initialLoadMetrics({
    commits,
    heap,
    performanceState,
    readyAt,
    renderedRows: await renderedRowCount(page),
    resourceTransferKb,
  });
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const openFilterField = async function openFilterField(page) {
  await page.getByRole("button", { name: /^Filter field/ }).click();
  const menu = page.getByRole("menu", { name: "Filter field" });
  await menu.getByRole("menuitemradio", { name: "Denomination" }).click();
};

/**
@param {string} character
@returns {string}
*/
const keyForCharacter = function keyForCharacter(character) {
  if (character === " ") {
    return "Space";
  }
  return character;
};

/**
@param {Page} page
@param {string} query
@returns {Promise<readonly number[]>}
*/
const measureFilterKeystrokes = async function measureFilterKeystrokes(
  page,
  query,
) {
  await installKeyTiming(page);
  /** @type {number[]} */
  const durations = [];
  await runSequentially(query.split(""), async (character) => {
    durations.push(await pressAndMeasure(page, keyForCharacter(character)));
  });
  return durations;
};

/**
@param {{ readonly commits: readonly import("./measure-types.js").CommitSample[], readonly durations: readonly number[], readonly performanceState: PerfState }} input
@returns {Record<string, number>}
*/
const filterMetrics = function filterMetrics({
  commits,
  durations,
  performanceState,
}) {
  const longTasks = longTaskSummary(performanceState.longTasks),
    commitStats = commitSummary(commits),
    durationStats = describeDurations(durations);
  return {
    filterCommitCount: commitStats.count,
    filterCommitMaxMs: commitStats.maxMs,
    filterCommitTotalMs: commitStats.totalMs,
    filterKeystrokeCount: durationStats.count,
    filterKeystrokeMaxMs: durationStats.maxMs,
    filterKeystrokeP95Ms: durationStats.p95Ms,
    filterLongTaskCount: longTasks.count,
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureFilterPhase = async function measureFilterPhase(page, plan) {
  await parkMouse(page);
  await openFilterField(page);
  const input = page.getByRole("searchbox", { name: "Filter Denomination" });
  await input.waitFor({ state: "visible", timeout: ACTION_TIMEOUT_MS });
  await input.focus();
  await resetPerformanceState(page);
  await clearCommits(page);
  const durations = await measureFilterKeystrokes(page, plan.filterQuery),
    commits = await readCommits(page),
    performanceState = await readPerformanceState(page);
  return filterMetrics({ commits, durations, performanceState });
};

const measureLoadModule = {
  measureFilterPhase,
  measureInitialLoad,
  waitForTableReady,
};

export default measureLoadModule;
