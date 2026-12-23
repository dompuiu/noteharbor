// Real-browser measurements for one fixture size.
//
// Every phase runs Chromium under CPU throttling with fresh browser contexts
// Where cold-cache image counts matter. The Table screen uses the existing
// `?perf` overlay so React commits arrive as `noteharbor:table-commit`
// PerformanceMeasure entries in the dev build.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable unicorn-js/isolated-functions -- page.evaluate callbacks run inside Chromium and use browser globals. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser contexts and processes close in finally blocks. */

/* eslint-disable eslint/max-statements -- Measurement phases list independent browser steps. */
/* eslint-disable eslint/no-use-before-define -- Top-level const functions all initialize before a measurement runs. */
import { chromium } from "playwright";

import metricsModule from "./metrics.js";
import processesModule from "./processes.js";

/** @typedef {import("playwright").Browser} Browser */
/** @typedef {import("playwright").BrowserContext} BrowserContext */
/** @typedef {import("playwright").CDPSession} CdpSession */
/** @typedef {import("playwright").Page} Page */
/** @typedef {import("./plan.js").FixturePlan} FixturePlan */
/** @typedef {{ readonly duration: number, readonly startTime: number }} LongTaskEntry */
/** @typedef {{ readonly startTime: number }} PaintEntry */
/** @typedef {{ fcp: number, lcp: PaintEntry[], longTasks: LongTaskEntry[] }} PerfState */
/** @typedef {typeof globalThis & { readonly __nhPerf?: PerfState }} PerfWindow */
/** @typedef {{ events: { duration: number, key: string }[] }} KeyTimingState */
/** @typedef {typeof globalThis & { readonly __nhKeyTiming?: KeyTimingState }} KeyWindow */
/** @typedef {{ readonly duration: number, readonly rows: number }} CommitSample */
/** @typedef {{ readonly domNodes: number, readonly jsHeapUsedMb: number }} HeapSample */
/** @typedef {{ readonly elapsedMs: number, readonly intervals: readonly number[] }} ScrollRaw */
/** @typedef {{ readonly fps: number, readonly frameP95Ms: number, readonly droppedFrameRatio: number, readonly frames: number }} ScrollSummary */
/** @typedef {{ readonly baseUrl: string, readonly browser: Browser, readonly plan: FixturePlan, readonly throttleRate: number }} FixtureMeasureOptions */
/** @typedef {{ readonly cdp: CdpSession, readonly imageRequests: string[], readonly page: Page }} MeasuredPage */

const { roundTo, percentile, describeDurations, sumNumbers } = metricsModule,
  { sleep } = processesModule,
  VIEWPORT_WIDTH = 1440,
  VIEWPORT_HEIGHT = 900,
  PARK_X = 1200,
  PARK_Y = 600,
  READY_TIMEOUT_MS = 60_000,
  ACTION_TIMEOUT_MS = 5000,
  DRAG_TIMEOUT_MS = 15_000,
  QUIET_POLL_MS = 50,
  QUIET_MAX_WAIT_MS = 10_000,
  QUIET_WINDOW_MS = 500,
  KEY_WAIT_TIMEOUT_MS = 5000,
  IMAGE_SETTLE_TIMEOUT_MS = 5000,
  SLIDESHOW_SETTLE_MS = 260,
  SCROLL_DURATION_MS = 1800,
  SHOWCASE_SCROLL_DURATION_MS = 1500,
  TABLE_SCROLL_STEP_PX = 180,
  SHOWCASE_SCROLL_STEP_PX = 220,
  SLIDESHOW_STEPS = 3,
  SLOW_FRAME_MS = 25,
  PERCENT_MS = 1000,
  DROP_DECIMALS = 3,
  BYTES_PER_MB = 1_048_576,
  P95_QUANTILE = 0.95,
  PARK_SETTLE_MS = 150,
  LCP_FALLBACK = 0,
  COMMIT_MEASURE = "noteharbor:table-commit",
  TABLE_ROW_SELECTOR = ".table-scroll-x tbody tr.table-row-link",
  SHOWCASE_CARD_SELECTOR = ".showcase-card",
  SHOWCASE_SCROLL_SELECTOR = ".showcase-screen > .screen-body",
  TABLE_SCROLL_SELECTOR = ".table-scroll-x";

/** @returns {void} */
const initializePerformanceObservers =
  function initializePerformanceObservers() {
    /** @type {PerfState} */
    const state = { fcp: 0, lcp: [], longTasks: [] };
    Reflect.set(globalThis, "__nhPerf", state);
    const longTaskObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          state.longTasks.push({
            duration: entry.duration,
            startTime: entry.startTime,
          });
        }
      }),
      paintObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === "first-contentful-paint") {
            state.fcp = entry.startTime;
          }
        }
      }),
      lcpObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          state.lcp.push({ startTime: entry.startTime });
        }
      });
    longTaskObserver.observe({ entryTypes: ["longtask"] });
    paintObserver.observe({ buffered: true, type: "paint" });
    lcpObserver.observe({ buffered: true, type: "largest-contentful-paint" });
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
  await context.addInitScript(initializePerformanceObservers);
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
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  });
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
@param {number} expectedNotes
@returns {Promise<number>}
*/
const waitForTableReady = async function waitForTableReady(
  page,
  expectedNotes,
) {
  const handle = await page.waitForFunction(
    (expected) => {
      const rows = document.querySelectorAll(
          ".table-scroll-x tbody tr.table-row-link",
        ).length,
        footer =
          document.querySelector(".table-footer-summary")?.textContent ?? "";
      if (rows > 0 && footer.includes(`of ${expected} notes`)) {
        return performance.now();
      }
      return false;
    },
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
    page.waitForFunction(
      () => {
        const images = [...document.querySelectorAll("img.table-thumb")].filter(
          (image) => image instanceof HTMLImageElement,
        );
        return images.every((image) => image.complete);
      },
      undefined,
      { timeout: IMAGE_SETTLE_TIMEOUT_MS },
    ),
  );
};

/**
@param {Page} page
@returns {Promise<PerfState>}
*/
const readPerformanceState = async function readPerformanceState(page) {
  return page.evaluate(() => {
    const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
    if (state === undefined) {
      throw new Error("perf observers are missing");
    }
    return {
      fcp: state.fcp,
      lcp: state.lcp.map((entry) => ({ startTime: entry.startTime })),
      longTasks: state.longTasks.map((entry) => ({ ...entry })),
    };
  });
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const resetPerformanceState = async function resetPerformanceState(page) {
  await page.evaluate(() => {
    const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
    if (state === undefined) {
      throw new Error("perf observers are missing");
    }
    state.longTasks = [];
    state.lcp = [];
    state.fcp = 0;
  });
};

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
@param {PerfState} performanceState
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
@param {Page} page
@returns {Promise<void>}
*/
const clearCommits = async function clearCommits(page) {
  await page.evaluate((name) => {
    performance.clearMeasures(name);
  }, COMMIT_MEASURE);
};

/**
@param {Page} page
@returns {Promise<readonly CommitSample[]>}
*/
const readCommits = async function readCommits(page) {
  return page.evaluate((name) => {
    const measures = performance
      .getEntriesByType("measure")
      .filter((entry) => entry.name === name);
    return measures.map((entry) => {
      const detail = /** @type {unknown} */ (Reflect.get(entry, "detail"));
      let rows = 0;
      if (
        typeof detail === "object" &&
        detail != undefined &&
        "rows" in detail &&
        typeof detail.rows === "number"
      ) {
        rows = detail.rows;
      }
      return { duration: entry.duration, rows };
    });
  }, COMMIT_MEASURE);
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

/**
@param {CdpSession} cdp
@returns {Promise<HeapSample>}
*/
const readHeap = async function readHeap(cdp) {
  await cdp.send("Performance.enable");
  const response =
      /** @type {{ readonly metrics: readonly { readonly name: string, readonly value: number }[] }} */ (
        await cdp.send("Performance.getMetrics")
      ),
    heapMetric = response.metrics.find(
      (entry) => entry.name === "JSHeapUsedSize",
    ),
    nodesMetric = response.metrics.find((entry) => entry.name === "Nodes");
  return {
    domNodes: Math.round(nodesMetric?.value ?? 0),
    jsHeapUsedMb: roundTo((heapMetric?.value ?? 0) / BYTES_PER_MB, 2),
  };
};

/**
@param {{ readonly durationMs: number, readonly page: Page, readonly selector: string, readonly step: number }} options
@returns {Promise<ScrollRaw>}
*/
const collectScrollRaw = async function collectScrollRaw({
  durationMs,
  page,
  selector,
  step,
}) {
  return page.evaluate(
    async ({ duration, scrollSelector, step: scrollStep }) => {
      const found = document.querySelector(scrollSelector);
      if (!(found instanceof HTMLElement)) {
        throw new TypeError("scroll container is missing");
      }
      found.scrollTop = 0;
      /** @type {number[]} */
      const intervals = [];
      /** @type {number} */
      let last = performance.now();
      const start = last;
      /** @type {Promise<void>} */
      const frame = new Promise((resolve) => {
        /** @param {number} now */
        const tick = (now) => {
          intervals.push(now - last);
          last = now;
          found.scrollTop += scrollStep;
          if (now - start < duration) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });
      await frame;
      return { elapsedMs: performance.now() - start, intervals };
    },
    { duration: durationMs, scrollSelector: selector, step },
  );
};

/**
@param {ScrollRaw} raw
@returns {ScrollSummary}
*/
const summarizeScroll = function summarizeScroll(raw) {
  const frames = raw.intervals.length,
    slowFrames = raw.intervals.filter(
      (interval) => interval > SLOW_FRAME_MS,
    ).length;
  let fps = 0,
    droppedFrameRatio = 0;
  if (frames !== 0) {
    fps = (frames * PERCENT_MS) / raw.elapsedMs;
    droppedFrameRatio = roundTo(slowFrames / frames, DROP_DECIMALS);
  }
  return {
    droppedFrameRatio,
    fps: roundTo(fps, 1),
    frameP95Ms: roundTo(percentile(raw.intervals, P95_QUANTILE), 2),
    frames,
  };
};

/**
@param {{ readonly durationMs: number, readonly page: Page, readonly selector: string, readonly step: number }} options
@returns {Promise<ScrollSummary>}
*/
const measureScroll = async function measureScroll(options) {
  const raw = await collectScrollRaw(options);
  return summarizeScroll(raw);
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const installKeyTiming = async function installKeyTiming(page) {
  await page.evaluate(() => {
    const target = /** @type {KeyWindow} */ (globalThis);
    if (target.__nhKeyTiming !== undefined) {
      return;
    }
    /** @type {KeyTimingState} */
    const state = { events: [] };
    Reflect.set(globalThis, "__nhKeyTiming", state);
    document.addEventListener(
      "keydown",
      (event) => {
        const started = performance.now();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            state.events.push({
              duration: performance.now() - started,
              key: event.key,
            });
          });
        });
      },
      { capture: true },
    );
  });
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const resetKeyTiming = async function resetKeyTiming(page) {
  await page.evaluate(() => {
    const state = /** @type {KeyWindow} */ (globalThis).__nhKeyTiming;
    if (state === undefined) {
      throw new Error("key timing listener is missing");
    }
    state.events = [];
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
  await page.waitForFunction(
    () => {
      const state = /** @type {KeyWindow} */ (globalThis).__nhKeyTiming;
      return state !== undefined && state.events.length > 0;
    },
    undefined,
    { polling: "raf", timeout: KEY_WAIT_TIMEOUT_MS },
  );
  return page.evaluate(() => {
    const keyState = /** @type {KeyWindow} */ (globalThis).__nhKeyTiming;
    return keyState?.events[0]?.duration ?? 0;
  });
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const openShowcaseFilterField = async function openShowcaseFilterField(page) {
  await page.getByRole("button", { name: /^Filter field/ }).click();
  const menu = page.getByRole("menu", { name: "Filter field" });
  await menu.getByRole("menuitemradio", { name: "Denomination" }).click();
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
  const durations = [];
  for (const character of query) {
    let key = character;
    if (character === " ") {
      key = "Space";
    }
    durations.push(await pressAndMeasure(page, key));
  }
  return durations;
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureFilterPhase = async function measureFilterPhase(page, plan) {
  await parkMouse(page);
  await openShowcaseFilterField(page);
  const input = page.getByRole("searchbox", { name: "Filter Denomination" });
  await input.waitFor({ state: "visible", timeout: ACTION_TIMEOUT_MS });
  await input.focus();
  await resetPerformanceState(page);
  await clearCommits(page);
  const durations = await measureFilterKeystrokes(page, plan.filterQuery),
    commits = await readCommits(page),
    performanceState = await readPerformanceState(page),
    longTasks = longTaskSummary(performanceState.longTasks),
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
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<Record<string, number>>}
*/
const measureInitialLoad = async function measureInitialLoad({
  measured,
  page,
  plan,
  tableUrl,
}) {
  await page.goto(tableUrl, {
    timeout: READY_TIMEOUT_MS,
    waitUntil: "domcontentloaded",
  });
  const readyAt = await waitForTableReady(page, plan.primaryNoteCount);
  await waitForTableImages(page);
  const performanceState = await settleQuiet(page);
  await parkMouse(page);
  const commits = await readCommits(page),
    heap = await readHeap(measured.cdp),
    longTasks = longTaskSummary(performanceState.longTasks),
    commitStats = commitSummary(commits);
  return {
    initialDomNodes: heap.domNodes,
    initialJsHeapMb: heap.jsHeapUsedMb,
    initialLongTaskCount: longTasks.count,
    initialLongTaskMaxMs: longTasks.maxMs,
    initialLongTaskTotalMs: longTasks.totalMs,
    initialReactCommitCount: commitStats.count,
    initialReactCommitMaxMs: commitStats.maxMs,
    initialReactCommitP95Ms: commitStats.p95Ms,
    initialReactCommitRowsMax: commitStats.rowsMax,
    initialReactCommitTotalMs: commitStats.totalMs,
    initialRenderedRows: await renderedRowCount(page),
    lcpMs: roundTo(lastLcp(performanceState.lcp), 2),
    tableReadyMs: roundTo(readyAt, 2),
    ttiMs: ttiAt(readyAt, performanceState),
  };
};

/**
@param {Page} page
@returns {Promise<number>}
*/
const renderedRowCount = async function renderedRowCount(page) {
  return page.locator(TABLE_ROW_SELECTOR).count();
};

/**
@param {Page} page
@returns {Promise<PerfState>}
*/
const settleQuiet = async function settleQuiet(page) {
  return page.evaluate(
    async ({ maxWaitMs, pollMs, quietMs }) => {
      const state = /** @type {PerfWindow} */ (globalThis).__nhPerf;
      if (state === undefined) {
        throw new Error("perf observers are missing");
      }
      const started = performance.now();
      for (;;) {
        await new Promise((resolve) => {
          setTimeout(resolve, pollMs);
        });
        const now = performance.now();
        let latest = started;
        for (const task of state.longTasks) {
          latest = Math.max(latest, task.startTime + task.duration);
        }
        if (now - latest >= quietMs || now - started >= maxWaitMs) {
          return {
            fcp: state.fcp,
            lcp: state.lcp.map((entry) => ({ startTime: entry.startTime })),
            longTasks: state.longTasks.map((entry) => ({ ...entry })),
          };
        }
      }
    },
    {
      maxWaitMs: QUIET_MAX_WAIT_MS,
      pollMs: QUIET_POLL_MS,
      quietMs: QUIET_WINDOW_MS,
    },
  );
};

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<Record<string, number>>}
*/
const measureInteractionPhase = async function measureInteractionPhase({
  measured,
  page,
  plan,
  tableUrl,
}) {
  await page.goto(tableUrl, {
    timeout: READY_TIMEOUT_MS,
    waitUntil: "domcontentloaded",
  });
  await waitForTableReady(page, plan.primaryNoteCount);
  await parkMouse(page);
  await installKeyTiming(page);
  const selection = await measureSelection(page, plan),
    cursor = await measureCursor(page, plan),
    hoverMs = await measureHover(page, plan),
    drag = await measureDrag(page, plan),
    scroll = await measureScrollPhase(page, measured),
    slideshow = await measureSlideshow(page, measured);
  return {
    ...selection,
    ...cursor,
    ...drag,
    ...scroll,
    ...slideshow,
    hoverPreviewMs: hoverMs,
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureSelection = async function measureSelection(page, plan) {
  await resetPerformanceState(page);
  await clearCommits(page);
  const result = await page.evaluate(async (label) => {
    const input = document.querySelector(
      `input[aria-label="${CSS.escape(label)}"]`,
    );
    if (!(input instanceof HTMLInputElement)) {
      throw new TypeError("selection checkbox is missing");
    }
    const started = performance.now();
    input.click();
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    return {
      checked: input.checked,
      duration: performance.now() - started,
    };
  }, plan.selectLabel);
  if (!result.checked) {
    throw new Error("selection click did not check the row");
  }
  const commits = await readCommits(page);
  await page.evaluate((label) => {
    const input = document.querySelector(
      `input[aria-label="${CSS.escape(label)}"]`,
    );
    if (input instanceof HTMLInputElement) {
      input.click();
    }
  }, plan.selectLabel);
  return {
    selectionCommitMaxMs: commitSummary(commits).maxMs,
    selectionMs: roundTo(result.duration, 2),
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureCursor = async function measureCursor(page, plan) {
  await page.evaluate((rowIndex) => {
    const row = document.querySelectorAll(
      ".table-scroll-x tbody tr.table-row-link",
    )[rowIndex];
    if (row instanceof HTMLElement) {
      row.focus();
    }
  }, plan.secondRowIndex);
  await resetPerformanceState(page);
  await clearCommits(page);
  const duration = await pressAndMeasure(page, "ArrowDown"),
    commits = await readCommits(page);
  return {
    cursorCommitMaxMs: commitSummary(commits).maxMs,
    cursorMs: roundTo(duration, 2),
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<number>}
*/
const measureHover = async function measureHover(page, plan) {
  await parkMouse(page);
  const thumbnail = page
      .getByAltText(`${plan.firstDenomination} front`)
      .first(),
    started = Date.now();
  await thumbnail.hover({ timeout: ACTION_TIMEOUT_MS });
  await page.waitForSelector(".table-thumb-preview.is-visible", {
    timeout: ACTION_TIMEOUT_MS,
  });
  const duration = Date.now() - started;
  await page.mouse.move(PARK_X, PARK_Y);
  await ignoreFailure(
    page.waitForSelector(".table-thumb-preview.is-visible", {
      state: "detached",
      timeout: ACTION_TIMEOUT_MS,
    }),
  );
  return roundTo(duration, 2);
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureDrag = async function measureDrag(page, plan) {
  await parkMouse(page);
  await resetPerformanceState(page);
  await clearCommits(page);
  const handle = page
      .getByRole("button", { name: `Reorder ${plan.firstDenomination}` })
      .first(),
    target = page.locator(TABLE_ROW_SELECTOR).nth(plan.secondRowIndex + 1),
    started = Date.now(),
    responsePromise = page.waitForResponse(
      (response) => {
        const isReorder =
          response
            .url()
            .includes(
              `/api/collections/${plan.primaryCollectionId}/notes/reorder`,
            ) && response.request().method() === "POST";
        return isReorder;
      },
      { timeout: DRAG_TIMEOUT_MS },
    );
  await handle.dragTo(target, { timeout: DRAG_TIMEOUT_MS });
  const response = await responsePromise;
  if (!response.ok()) {
    throw new Error(`drag reorder failed with HTTP ${response.status()}`);
  }
  await page.waitForFunction(
    ({ first, second }) => {
      const row = document.querySelector(
        ".table-scroll-x tbody tr.table-row-link",
      );
      return (
        row?.textContent != undefined &&
        row.textContent.includes(second) &&
        !row.textContent.includes(first)
      );
    },
    {
      first: plan.firstDenomination,
      second: plan.secondDenomination,
    },
    { timeout: ACTION_TIMEOUT_MS },
  );
  await waitForPaint(page);
  const duration = Date.now() - started,
    commits = await readCommits(page);
  return {
    dragCommitMaxMs: commitSummary(commits).maxMs,
    dragReorderMs: roundTo(duration, 2),
  };
};

/**
@param {Page} page
@param {MeasuredPage} measured
@returns {Promise<Record<string, number>>}
*/
const measureScrollPhase = async function measureScrollPhase(page, measured) {
  measured.imageRequests.length = 0;
  await resetPerformanceState(page);
  await clearCommits(page);
  const summary = await measureScroll({
    durationMs: SCROLL_DURATION_MS,
    page,
    selector: TABLE_SCROLL_SELECTOR,
    step: TABLE_SCROLL_STEP_PX,
  });
  await sleep(QUIET_POLL_MS * 2);
  return {
    scrollDroppedFrameRatio: summary.droppedFrameRatio,
    scrollFps: summary.fps,
    scrollFrameP95Ms: summary.frameP95Ms,
    scrollImageRequests: measured.imageRequests.length,
  };
};

/**
@param {Page} page
@param {MeasuredPage} measured
@returns {Promise<Record<string, number>>}
*/
const measureSlideshow = async function measureSlideshow(page, measured) {
  await page.evaluate(() => {
    const scroller = document.querySelector(".table-scroll-x");
    if (scroller !== null) {
      scroller.scrollTop = 0;
    }
  });
  await sleep(QUIET_POLL_MS * 2);
  await parkMouse(page);
  await resetPerformanceState(page);
  await clearCommits(page);
  await page.locator(TABLE_ROW_SELECTOR).first().click({
    timeout: ACTION_TIMEOUT_MS,
  });
  await page.waitForSelector(".slideshow-screen", {
    timeout: ACTION_TIMEOUT_MS,
  });
  await sleep(SLIDESHOW_SETTLE_MS);
  const durations = [],
    stepImageRequests = [];
  for (let index = 0; index < SLIDESHOW_STEPS; index += 1) {
    measured.imageRequests.length = 0;
    durations.push(await pressAndMeasure(page, "ArrowRight"));
    await sleep(SLIDESHOW_SETTLE_MS);
    stepImageRequests.push(measured.imageRequests.length);
  }
  const commits = await readCommits(page),
    durationStats = describeDurations(durations);
  return {
    slideshowCommitMaxMs: commitSummary(commits).maxMs,
    slideshowStepImageRequestsMax: Math.max(0, ...stepImageRequests),
    slideshowStepMaxMs: durationStats.maxMs,
    slideshowStepP95Ms: durationStats.p95Ms,
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<number>}
*/
const waitForShowcaseCards = async function waitForShowcaseCards(page, plan) {
  const handle = await page.waitForFunction(
    ({ expected, selector }) => {
      if (document.querySelectorAll(selector).length === expected) {
        return performance.now();
      }
      return false;
    },
    { expected: plan.showcaseCards, selector: SHOWCASE_CARD_SELECTOR },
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
    page.waitForFunction(
      (selector) => {
        const images = [...document.querySelectorAll(`${selector} img`)].filter(
          (image) => image instanceof HTMLImageElement,
        );
        return images.length > 0 && images.every((image) => image.complete);
      },
      SHOWCASE_CARD_SELECTOR,
      { timeout: IMAGE_SETTLE_TIMEOUT_MS },
    ),
  );
};

/**
@param {{ readonly baseUrl: string, readonly browser: Browser, readonly plan: FixturePlan, readonly throttleRate: number }} options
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
    const { cdp, imageRequests, page } = await createMeasuredPage(
      context,
      throttleRate,
    );
    await page.goto(`${baseUrl}/portfolio/showcases/${plan.showcase.id}/view`, {
      timeout: READY_TIMEOUT_MS,
      waitUntil: "domcontentloaded",
    });
    const readyAt = await waitForShowcaseCards(page, plan);
    await waitForShowcaseImages(page);
    const performanceState = await settleQuiet(page);
    await parkMouse(page);
    const heap = await readHeap(cdp),
      imageCount = imageRequests.length,
      longTasks = longTaskSummary(performanceState.longTasks);
    imageRequests.length = 0;
    const scroll = await measureScroll({
      durationMs: SHOWCASE_SCROLL_DURATION_MS,
      page,
      selector: SHOWCASE_SCROLL_SELECTOR,
      step: SHOWCASE_SCROLL_STEP_PX,
    });
    return {
      showcaseDomNodes: heap.domNodes,
      showcaseImageRequests: imageCount,
      showcaseJsHeapMb: heap.jsHeapUsedMb,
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

/**
@param {{ readonly baseUrl: string, readonly browser: Browser, readonly plan: FixturePlan, readonly throttleRate: number }} options
@returns {Promise<Record<string, number>>}
*/
const measureTableFixture = async function measureTableFixture({
  baseUrl,
  browser,
  plan,
  throttleRate,
}) {
  const tableUrl = `${baseUrl}/catalog/collections/${plan.primaryCollectionId}/view?perf`,
    context = await createContext(browser);
  try {
    const measured = await createMeasuredPage(context, throttleRate),
      { page } = measured;
    const initial = await measureInitialLoad({
        measured,
        page,
        plan,
        tableUrl,
      }),
      initialImageRequests = measured.imageRequests.length;
    measured.imageRequests.length = 0;
    const filter = await measureFilterPhase(page, plan);
    measured.imageRequests.length = 0;
    const interactions = await measureInteractionPhase({
      measured,
      page,
      plan,
      tableUrl,
    });
    return {
      ...initial,
      ...filter,
      ...interactions,
      initialImageRequests,
    };
  } finally {
    await context.close();
  }
};

/**
@param {FixtureMeasureOptions} options
@returns {Promise<Record<string, number>>}
*/
const measureFixture = async function measureFixture({
  baseUrl,
  browser,
  plan,
  throttleRate,
}) {
  const table = await measureTableFixture({
    baseUrl,
    browser,
    plan,
    throttleRate,
  });
  const showcase = await measureShowcasePhase({
    baseUrl,
    browser,
    plan,
    throttleRate,
  });
  return {
    ...table,
    ...showcase,
  };
};

const measureModule = {
  launchBrowser,
  measureFixture,
  warmupApp,
};

export default measureModule;
