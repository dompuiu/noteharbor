// Launch Chromium pages and read their browser-level performance state.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-lines -- Browser read and timing helpers stay together. */
/* eslint-disable eslint/max-statements -- Browser setup lists independent steps. */
import { chromium } from "playwright";

import measureConstantsModule from "./measure-constants.js";
import measurePageLifecycleModule from "./measure-page-lifecycle.js";
import metricsModule from "./metrics.js";
import processChildrenModule from "./process-children.js";

/** @typedef {import("./measure-types.js").Browser} Browser */
/** @typedef {import("./measure-types.js").BrowserContext} BrowserContext */
/** @typedef {import("./measure-types.js").CdpSession} CdpSession */
/** @typedef {import("./measure-types.js").HeapSample} HeapSample */
/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./measure-types.js").PerfState} PerfState */
/** @typedef {import("./measure-types.js").RetainedHeapSample} RetainedHeapSample */

const {
    BYTES_PER_KB,
    BYTES_PER_MB,
    COMMIT_MEASURE,
    KEY_WAIT_TIMEOUT_MS,
    PARK_SETTLE_MS,
    PARK_X,
    PARK_Y,
    QUIET_MAX_WAIT_MS,
    QUIET_POLL_MS,
    QUIET_WINDOW_MS,
    VIEWPORT_HEIGHT,
    VIEWPORT_WIDTH,
  } = measureConstantsModule,
  {
    clearCommitsInPage,
    hasKeyTimingEventInPage,
    initializePerformanceState,
    installKeyTimingInPage,
    observeLongTasks,
    observePaints,
    readAttachedElementCountInPage,
    readCommitsInPage,
    readFirstKeyDurationInPage,
    readPerformanceStateInPage,
    readResourceTransferBytesInPage,
    resetKeyTimingInPage,
    resetPerformanceStateInPage,
    settleQuietInPage,
    waitForPaintInPage,
  } = measurePageLifecycleModule,
  { roundTo } = metricsModule,
  { sleep } = processChildrenModule;

/**
Disable React's development-only component timing hooks.
@returns {void}
*/
const disableReactDevelopmentTimingInPage =
  function disableReactDevelopmentTimingInPage() {
    // React's dev build deep-diffs changed props for the browser performance
    // Timeline; with many split components that dominates benchmark timings.
    Reflect.set(console, "timeStamp", undefined);
  };

/** @returns {Promise<Browser>} */
const launchBrowser = async function launchBrowser() {
  return chromium.launch({ headless: true });
};

/**
@param {Promise<unknown>} promise
@returns {Promise<void>}
*/
const ignoreFailure = async function ignoreFailure(promise) {
  try {
    await promise;
  } catch {
    // Optional waits time out on pages without the element.
  }
};

/**
@param {Browser} browser
@returns {Promise<BrowserContext>}
*/
const createContext = async function createContext(browser) {
  const context = await browser.newContext({
    viewport: { height: VIEWPORT_HEIGHT, width: VIEWPORT_WIDTH },
  });
  await context.addInitScript(disableReactDevelopmentTimingInPage);
  await context.addInitScript(initializePerformanceState);
  await context.addInitScript(observeLongTasks);
  await context.addInitScript(observePaints);
  return context;
};

/**
@param {BrowserContext} context
@param {number} throttleRate
@returns {Promise<MeasuredPage>}
*/
const createMeasuredPage = async function createMeasuredPage(
  context,
  throttleRate,
) {
  const page = await context.newPage(),
    cdp = await context.newCDPSession(page),
    imageRequests = /** @type {string[]} */ ([]);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttleRate });
  page.on("request", (request) => {
    if (request.url().includes("/api/images/")) {
      imageRequests.push(request.url());
    }
  });
  return { cdp, imageRequests, page };
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const waitForPaint = async function waitForPaint(page) {
  await page.evaluate(waitForPaintInPage);
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const parkMouse = async function parkMouse(page) {
  await page.mouse.move(PARK_X, PARK_Y);
  await sleep(PARK_SETTLE_MS);
};

/**
@param {Page} page
@returns {Promise<PerfState>}
*/
const readPerformanceState = async function readPerformanceState(page) {
  return page.evaluate(readPerformanceStateInPage);
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const resetPerformanceState = async function resetPerformanceState(page) {
  await page.evaluate(resetPerformanceStateInPage);
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const clearCommits = async function clearCommits(page) {
  await page.evaluate(clearCommitsInPage, COMMIT_MEASURE);
};

/**
@param {Page} page
@returns {Promise<readonly import("./measure-types.js").CommitSample[]>}
*/
const readCommits = async function readCommits(page) {
  return page.evaluate(readCommitsInPage, COMMIT_MEASURE);
};

/**
@param {readonly { readonly name: string, readonly value: number }[]} metrics
@param {string} name
@returns {number}
*/
const heapMetricValue = function heapMetricValue(metrics, name) {
  const metric = metrics.find((entry) => entry.name === name);
  return metric?.value ?? 0;
};

/**
@param {CdpSession} cdp
@returns {Promise<{ readonly cdpNodes: number, readonly jsHeapUsedMb: number }>}
*/
const readCdpMetrics = async function readCdpMetrics(cdp) {
  await cdp.send("Performance.enable");
  const { metrics } =
    /** @type {{ readonly metrics: readonly { readonly name: string, readonly value: number }[] }} */ (
      await cdp.send("Performance.getMetrics")
    );
  return {
    cdpNodes: Math.round(heapMetricValue(metrics, "Nodes")),
    jsHeapUsedMb: roundTo(
      heapMetricValue(metrics, "JSHeapUsedSize") / BYTES_PER_MB,
      2,
    ),
  };
};

/**
@param {CdpSession} cdp
@returns {Promise<void>}
*/
const forceGarbageCollection = async function forceGarbageCollection(cdp) {
  await cdp.send("HeapProfiler.enable");
  await cdp.send("HeapProfiler.collectGarbage");
};

/**
@param {CdpSession} cdp
@returns {Promise<number>}
*/
const readRetainedHeapMb = async function readRetainedHeapMb(cdp) {
  await forceGarbageCollection(cdp);
  const after = await readCdpMetrics(cdp);
  return after.jsHeapUsedMb;
};

/**
@param {CdpSession} cdp
@param {Page} page
@returns {Promise<HeapSample>}
*/
const readHeap = async function readHeap(cdp, page) {
  const before = await readCdpMetrics(cdp),
    attachedElements = await page.evaluate(readAttachedElementCountInPage),
    retainedHeapMb = await readRetainedHeapMb(cdp);
  return {
    attachedElements,
    cdpNodes: before.cdpNodes,
    harnessHeapMb: before.jsHeapUsedMb,
    retainedHeapMb,
  };
};

/**
@param {CdpSession} cdp
@param {Page} page
@returns {Promise<RetainedHeapSample>}
*/
const readRetainedHeap = async function readRetainedHeap(cdp, page) {
  const attachedElements = await page.evaluate(readAttachedElementCountInPage),
    retainedHeapMb = await readRetainedHeapMb(cdp);
  return { attachedElements, retainedHeapMb };
};

/**
@param {Page} page
@returns {Promise<number>}
*/
const readResourceTransferKb = async function readResourceTransferKb(page) {
  const bytes = await page.evaluate(readResourceTransferBytesInPage);
  return roundTo(bytes / BYTES_PER_KB, 2);
};

/**
@param {Page} page
@returns {Promise<PerfState>}
*/
const settleQuiet = async function settleQuiet(page) {
  return page.evaluate(settleQuietInPage, {
    maxWaitMs: QUIET_MAX_WAIT_MS,
    pollMs: QUIET_POLL_MS,
    quietMs: QUIET_WINDOW_MS,
  });
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const installKeyTiming = async function installKeyTiming(page) {
  await page.evaluate(installKeyTimingInPage);
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const resetKeyTiming = async function resetKeyTiming(page) {
  await page.evaluate(resetKeyTimingInPage);
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const waitForKeyEvent = async function waitForKeyEvent(page) {
  await page.waitForFunction(hasKeyTimingEventInPage, undefined, {
    polling: "raf",
    timeout: KEY_WAIT_TIMEOUT_MS,
  });
};

/**
@param {Page} page
@param {string} key
@returns {Promise<number>}
*/
const pressAndMeasure = async function pressAndMeasure(page, key) {
  await resetKeyTiming(page);
  await page.keyboard.press(key);
  await waitForKeyEvent(page);
  return page.evaluate(readFirstKeyDurationInPage);
};

const measureBrowserModule = {
  clearCommits,
  createContext,
  createMeasuredPage,
  ignoreFailure,
  installKeyTiming,
  launchBrowser,
  parkMouse,
  pressAndMeasure,
  readCommits,
  readHeap,
  readPerformanceState,
  readResourceTransferKb,
  readRetainedHeap,
  resetPerformanceState,
  settleQuiet,
  waitForPaint,
};

export default measureBrowserModule;
