// Long-list interaction measurements on the warm table page.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Interaction phases list independent steps. */
/* eslint-disable eslint/max-lines -- Interaction measurement steps stay together. */
/* eslint-disable eslint/max-lines-per-function -- Interaction phases keep setup and teardown together. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser handles close in finally blocks. */
import measureBrowserModule from "./measure-browser.js";
import measureConstantsModule from "./measure-constants.js";
import measureLoadModule from "./measure-load.js";
import measurePageInteractionsModule from "./measure-page-interactions.js";
import measurePageLifecycleModule from "./measure-page-lifecycle.js";
import measurePhasesModule from "./measure-phases.js";
import measureScrollModule from "./measure-scroll.js";
import measureSlideshowModule from "./measure-slideshow.js";
import measureTimingModule from "./measure-timing.js";
import metricsModule from "./metrics.js";
import processChildrenModule from "./process-children.js";
import runSequentially from "./sequential.js";

/** @typedef {import("./measure-types.js").FixturePlan} FixturePlan */
/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./runner-types.js").PhaseResult} PhaseResult */
/** @typedef {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan }} InteractionContext */
/** @typedef {{ readonly name: string, readonly run: (context: InteractionContext) => Promise<Record<string, number>> }} InteractionStep */

const {
    ACTION_TIMEOUT_MS,
    DRAG_TIMEOUT_MS,
    LONG_SCROLL_STEPS,
    P95_QUANTILE,
    PARK_X,
    PARK_Y,
    QUIET_POLL_MS,
    READY_TIMEOUT_MS,
    SCROLL_DURATION_MS,
    TABLE_ROW_SELECTOR,
    TABLE_SCROLL_SELECTOR,
    TABLE_SCROLL_STEP_PX,
  } = measureConstantsModule,
  {
    clearCommits,
    createContext,
    createMeasuredPage,
    ignoreFailure,
    installKeyTiming,
    parkMouse,
    pressAndMeasure,
    readCommits,
    readPerformanceState,
    readRetainedHeap,
    resetPerformanceState,
    settleQuiet,
    waitForPaint,
  } = measureBrowserModule,
  {
    focusRowAtInPage,
    isDragRowSwappedInPage,
    measureActionsMenuInPage,
    selectionClickInPage,
    uncheckSelectionInPage,
  } = measurePageInteractionsModule,
  { measureScroll, scrollLongList } = measureScrollModule,
  { isThumbPreviewImageLoadedInPage, readAttachedElementCountInPage } =
    measurePageLifecycleModule,
  { INTERACTION_PHASE_NAMES, capturePhase, failedPhases, mergePhaseMetrics } =
    measurePhasesModule,
  { waitForTableReady } = measureLoadModule,
  { measureSlideshow } = measureSlideshowModule,
  { commitSummary, lastLcp, longTaskSummary, ttiAt } = measureTimingModule,
  { percentile, roundTo } = metricsModule,
  { sleep } = processChildrenModule,
  ALL_NOTES_FILTER_FIELD_LABEL = "Filter field",
  ALL_NOTES_FILTER_LABEL = "Denomination",
  ALL_NOTES_FILTER_QUERY_LABEL = "Filter Denomination",
  ALL_NOTES_MENU_SETTLE_MS = 20,
  ALL_NOTES_WARM_THROTTLE = 1;

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureSelection = async function measureSelection(page, plan) {
  await resetPerformanceState(page);
  await clearCommits(page);
  const result = await page.evaluate(selectionClickInPage, plan.selectLabel);
  if (!result.checked) {
    throw new Error("selection click did not check the row");
  }
  const commits = await readCommits(page);
  await page.evaluate(uncheckSelectionInPage, plan.selectLabel);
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
  await page.evaluate(focusRowAtInPage, plan.secondRowIndex);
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
@param {MeasuredPage} measured
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureHover = async function measureHover(page, measured, plan) {
  await parkMouse(page);
  measured.imageRequests.length = 0;
  const thumbnail = page
      .getByAltText(`${plan.firstDenomination} front`)
      .first(),
    started = Date.now();
  await thumbnail.hover({ timeout: ACTION_TIMEOUT_MS });
  await page.waitForSelector(".table-thumb-preview.is-visible", {
    timeout: ACTION_TIMEOUT_MS,
  });
  const duration = Date.now() - started;
  await page.waitForFunction(isThumbPreviewImageLoadedInPage, undefined, {
    timeout: ACTION_TIMEOUT_MS,
  });
  const hoverPreviewImageRequests = measured.imageRequests.length;
  await page.mouse.move(PARK_X, PARK_Y);
  await ignoreFailure(
    page.waitForSelector(".table-thumb-preview.is-visible", {
      state: "detached",
      timeout: ACTION_TIMEOUT_MS,
    }),
  );
  return {
    hoverPreviewImageRequests,
    hoverPreviewMs: roundTo(duration, 2),
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<import("playwright").Response>}
*/
const waitForReorderResponse = async function waitForReorderResponse(
  page,
  plan,
) {
  return page.waitForResponse(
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
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<void>}
*/
const waitForDragDrop = async function waitForDragDrop(page, plan) {
  await page.waitForFunction(
    isDragRowSwappedInPage,
    {
      first: plan.firstDenomination,
      second: plan.secondDenomination,
    },
    { timeout: ACTION_TIMEOUT_MS },
  );
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<{ readonly handle: import("playwright").Locator, readonly responsePromise: Promise<import("playwright").Response>, readonly started: number, readonly target: import("playwright").Locator }>}
*/
const startDragMeasurement = async function startDragMeasurement(page, plan) {
  await parkMouse(page);
  await resetPerformanceState(page);
  await clearCommits(page);
  const handle = page
      .getByRole("button", { name: `Reorder ${plan.firstDenomination}` })
      .first(),
    target = page.locator(TABLE_ROW_SELECTOR).nth(plan.secondRowIndex + 1),
    started = Date.now(),
    responsePromise = waitForReorderResponse(page, plan);
  return { handle, responsePromise, started, target };
};

/**
@param {import("playwright").Response} response
@returns {void}
*/
const assertReorderAccepted = function assertReorderAccepted(response) {
  if (!response.ok()) {
    throw new Error(`drag reorder failed with HTTP ${response.status()}`);
  }
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureDrag = async function measureDrag(page, plan) {
  const { handle, responsePromise, started, target } =
    await startDragMeasurement(page, plan);
  await handle.dragTo(target, { timeout: DRAG_TIMEOUT_MS });
  assertReorderAccepted(await responsePromise);
  await waitForDragDrop(page, plan);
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
  const scrollImageRequests = measured.imageRequests.length;
  measured.imageRequests.length = 0;
  await scrollLongList({
    page,
    selector: TABLE_SCROLL_SELECTOR,
    steps: LONG_SCROLL_STEPS,
  });
  await sleep(QUIET_POLL_MS * 2);
  const longMemory = await readRetainedHeap(measured.cdp, page);
  return {
    longScrollAttachedDomElements: longMemory.attachedElements,
    longScrollRetainedHeapMb: longMemory.retainedHeapMb,
    scrollDroppedFrameRatio: summary.droppedFrameRatio,
    scrollFps: summary.fps,
    scrollFrameP95Ms: summary.frameP95Ms,
    scrollImageRequests,
  };
};

/**
@param {Page} page
@param {FixturePlan} plan
@param {string} tableUrl
@returns {Promise<void>}
*/
const prepareInteractionPage = async function prepareInteractionPage(
  page,
  plan,
  tableUrl,
) {
  await page.goto(tableUrl, {
    timeout: READY_TIMEOUT_MS,
    waitUntil: "domcontentloaded",
  });
  await waitForTableReady(page, plan.primaryNoteCount);
  await settleQuiet(page);
  await parkMouse(page);
  await installKeyTiming(page);
};

/** @type {readonly InteractionStep[]} */
const INTERACTION_STEPS = [
  {
    name: "selection",
    run: async (context) => measureSelection(context.page, context.plan),
  },
  {
    name: "cursor",
    run: async (context) => measureCursor(context.page, context.plan),
  },
  {
    name: "hover",
    run: async (context) =>
      measureHover(context.page, context.measured, context.plan),
  },
  {
    name: "drag",
    run: async (context) => measureDrag(context.page, context.plan),
  },
  {
    name: "scroll",
    run: async (context) => measureScrollPhase(context.page, context.measured),
  },
  {
    name: "slideshow",
    run: async (context) => measureSlideshow(context.page, context.measured),
  },
];

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan }} context
@returns {Promise<{ readonly metrics: Record<string, number>, readonly phases: readonly PhaseResult[] }>}
*/
const measureInteractionMetrics = async function measureInteractionMetrics(
  context,
) {
  /** @type {PhaseResult[]} */
  const phases = [];
  await runSequentially(INTERACTION_STEPS, async (step) => {
    phases.push(await capturePhase(step.name, async () => step.run(context)));
  });
  return { metrics: mergePhaseMetrics(phases), phases };
};

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<{ readonly metrics: Record<string, number>, readonly phases: readonly PhaseResult[] }>}
*/
const measureInteractionPhase = async function measureInteractionPhase({
  measured,
  page,
  plan,
  tableUrl,
}) {
  try {
    await prepareInteractionPage(page, plan, tableUrl);
  } catch (error) {
    return {
      metrics: {},
      phases: failedPhases(INTERACTION_PHASE_NAMES, error),
    };
  }
  return measureInteractionMetrics({ measured, page, plan });
};

/**
@param {Page} page
@param {string} baseUrl
@param {number} totalNotes
@returns {Promise<number>}
*/
const openAllNotes = async function openAllNotes(page, baseUrl, totalNotes) {
  await page.goto(`${baseUrl}/catalog/all-notes?perf`, {
    timeout: READY_TIMEOUT_MS,
    waitUntil: "domcontentloaded",
  });
  return waitForTableReady(page, totalNotes);
};

/**
@param {{ readonly baseUrl: string, readonly browser: import("./measure-types.js").Browser, readonly plan: FixturePlan }} options
@returns {Promise<void>}
*/
const warmAllNotes = async function warmAllNotes({ baseUrl, browser, plan }) {
  const context = await createContext(browser);
  try {
    const { page } = await createMeasuredPage(context, ALL_NOTES_WARM_THROTTLE);
    await openAllNotes(page, baseUrl, plan.totalNotes);
  } finally {
    await context.close();
  }
};

/**
@param {Page} page
@returns {Promise<{ readonly items: number, readonly openMs: number }>}
*/
const measureAllNotesMenu = async function measureAllNotesMenu(page) {
  const result = await page.evaluate(measureActionsMenuInPage);
  if (!result.isOpen) {
    throw new Error("all-notes actions menu did not open");
  }
  if (!result.isClosed) {
    throw new Error("all-notes actions menu did not close");
  }
  await sleep(ALL_NOTES_MENU_SETTLE_MS);
  return { items: result.items, openMs: roundTo(result.duration, 2) };
};

/**
@param {Page} page
@returns {Promise<void>}
*/
const openDenominationFilter = async function openDenominationFilter(page) {
  await page.getByRole("button", { name: /^Filter field/ }).click();
  await page
    .getByRole("menu", { name: ALL_NOTES_FILTER_FIELD_LABEL })
    .getByRole("menuitemradio", { name: ALL_NOTES_FILTER_LABEL })
    .click();
  const input = page.getByRole("searchbox", {
    name: ALL_NOTES_FILTER_QUERY_LABEL,
  });
  await input.waitFor({ state: "visible", timeout: ACTION_TIMEOUT_MS });
  await input.focus();
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<number[]>}
*/
const collectFilterKeystrokes = async function collectFilterKeystrokes(
  page,
  plan,
) {
  await resetPerformanceState(page);
  /** @type {number[]} */
  const keystrokes = [];
  await runSequentially(plan.filterQuery.split(""), async (character) => {
    const duration = await pressAndMeasure(page, character);
    keystrokes.push(duration);
  });
  return keystrokes;
};

/**
@param {Page} page
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureAllNotesFilter = async function measureAllNotesFilter(page, plan) {
  await openDenominationFilter(page);
  const keystrokes = await collectFilterKeystrokes(page, plan),
    performanceState = await readPerformanceState(page),
    longTasks = longTaskSummary(performanceState.longTasks);
  return {
    filterKeystrokeMaxMs: roundTo(Math.max(...keystrokes), 2),
    filterKeystrokeP95Ms: roundTo(percentile(keystrokes, P95_QUANTILE), 2),
    filterLongTaskCount: longTasks.count,
  };
};

/**
@param {Page} page
@returns {Promise<{ readonly attached: number, readonly rows: number }>}
*/
const readAllNotesPageState = async function readAllNotesPageState(page) {
  const rows = await page.locator(TABLE_ROW_SELECTOR).count(),
    attached = await page.evaluate(readAttachedElementCountInPage);
  return { attached, rows };
};

/**
@param {{ readonly performanceState: import("./measure-types.js").PerfState, readonly readyAt: number, readonly state: Awaited<ReturnType<typeof readAllNotesPageState>> }} options
@returns {Record<string, number>}
*/
const buildAllNotesLoadMetrics = function buildAllNotesLoadMetrics(options) {
  const { performanceState, readyAt, state } = options,
    longTasks = longTaskSummary(performanceState.longTasks);
  return {
    allNotesAttachedDomElements: state.attached,
    allNotesLcpMs: roundTo(lastLcp(performanceState.lcp), 2),
    allNotesLongTaskCount: longTasks.count,
    allNotesLongTaskMaxMs: longTasks.maxMs,
    allNotesLongTaskTotalMs: longTasks.totalMs,
    allNotesReadyMs: roundTo(readyAt, 2),
    allNotesRenderedRows: state.rows,
    allNotesTtiMs: ttiAt(readyAt, performanceState),
  };
};

/**
@param {{ readonly baseUrl: string, readonly browser: import("./measure-types.js").Browser, readonly plan: FixturePlan, readonly throttleRate: number }} options
@returns {Promise<Record<string, number>>}
*/
const measureAllNotes = async function measureAllNotes(options) {
  const { baseUrl, browser, plan, throttleRate } = options;
  await warmAllNotes({ baseUrl, browser, plan });
  const context = await createContext(browser);
  try {
    const { page } = await createMeasuredPage(context, throttleRate),
      readyAt = await openAllNotes(page, baseUrl, plan.totalNotes);
    await installKeyTiming(page);
    const performanceState = await settleQuiet(page),
      state = await readAllNotesPageState(page),
      menu = await measureAllNotesMenu(page),
      filter = await measureAllNotesFilter(page, plan);
    return {
      ...buildAllNotesLoadMetrics({ performanceState, readyAt, state }),
      allNotesMenuItems: menu.items,
      allNotesMenuOpenMs: menu.openMs,
      ...filter,
    };
  } finally {
    await context.close();
  }
};

const measureInteractionsModule = {
  measureAllNotes,
  measureInteractionPhase,
};

export default measureInteractionsModule;
