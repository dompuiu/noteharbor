// Long-list interaction measurements on the warm table page.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Interaction phases list independent steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser handles close in finally blocks. */
import measureBrowserModule from "./measure-browser.js";
import measureConstantsModule from "./measure-constants.js";
import measureLoadModule from "./measure-load.js";
import measurePageInteractionsModule from "./measure-page-interactions.js";
import measureScrollModule from "./measure-scroll.js";
import measureSlideshowModule from "./measure-slideshow.js";
import measureTimingModule from "./measure-timing.js";
import metricsModule from "./metrics.js";
import processChildrenModule from "./process-children.js";

/** @typedef {import("./measure-types.js").FixturePlan} FixturePlan */
/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */

const {
    ACTION_TIMEOUT_MS,
    DRAG_TIMEOUT_MS,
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
    ignoreFailure,
    installKeyTiming,
    parkMouse,
    pressAndMeasure,
    readCommits,
    resetPerformanceState,
    settleQuiet,
    waitForPaint,
  } = measureBrowserModule,
  {
    isDragRowSwappedInPage,
    focusRowAtInPage,
    selectionClickInPage,
    uncheckSelectionInPage,
  } = measurePageInteractionsModule,
  { measureScroll } = measureScrollModule,
  { waitForTableReady } = measureLoadModule,
  { measureSlideshow } = measureSlideshowModule,
  { commitSummary } = measureTimingModule,
  { roundTo } = metricsModule,
  { sleep } = processChildrenModule;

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
  return {
    scrollDroppedFrameRatio: summary.droppedFrameRatio,
    scrollFps: summary.fps,
    scrollFrameP95Ms: summary.frameP95Ms,
    scrollImageRequests: measured.imageRequests.length,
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

/**
@param {Page} page
@param {MeasuredPage} measured
@param {FixturePlan} plan
@returns {Promise<Record<string, number>>}
*/
const measureInteractionMetrics = async function measureInteractionMetrics(
  page,
  measured,
  plan,
) {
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
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<Record<string, number>>}
*/
const measureInteractionPhase = async function measureInteractionPhase({
  measured,
  page,
  plan,
  tableUrl,
}) {
  await prepareInteractionPage(page, plan, tableUrl);
  return measureInteractionMetrics(page, measured, plan);
};

const measureInteractionsModule = {
  measureInteractionPhase,
};

export default measureInteractionsModule;
