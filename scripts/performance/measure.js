// Real-browser measurements for one fixture size.
//
// Every phase runs Chromium under CPU throttling with fresh browser contexts
// Where cold-cache image counts matter. The Table screen uses the existing
// `?perf` overlay so React commits arrive as `noteharbor:table-commit`
// PerformanceMeasure entries in the dev build.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Measurement phases list independent browser steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Browser contexts close in finally blocks. */
import measureBrowserModule from "./measure-browser.js";
import measureInteractionsModule from "./measure-interactions.js";
import measureLoadModule from "./measure-load.js";
import measureShowcaseModule from "./measure-showcase.js";

/** @typedef {import("./measure-types.js").FixtureMeasureOptions} FixtureMeasureOptions */
/** @typedef {import("./measure-types.js").FixturePlan} FixturePlan */
/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */

const { createContext, createMeasuredPage, launchBrowser } =
    measureBrowserModule,
  { measureInteractionPhase } = measureInteractionsModule,
  { measureFilterPhase, measureInitialLoad } = measureLoadModule,
  { measureShowcasePhase, warmupApp } = measureShowcaseModule;

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<{ readonly filter: Record<string, number>, readonly initial: Record<string, number>, readonly initialImageRequests: number }>}
*/
const measureInitialAndFilter = async function measureInitialAndFilter(
  options,
) {
  const initial = await measureInitialLoad(options),
    initialImageRequests = options.measured.imageRequests.length;
  options.measured.imageRequests.length = 0;
  const filter = await measureFilterPhase(options.page, options.plan);
  options.measured.imageRequests.length = 0;
  return { filter, initial, initialImageRequests };
};

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<{ readonly filter: Record<string, number>, readonly initial: Record<string, number>, readonly initialImageRequests: number, readonly interactions: Record<string, number> }>}
*/
const measureTablePhases = async function measureTablePhases(options) {
  const { filter, initial, initialImageRequests } =
    await measureInitialAndFilter(options);
  const interactions = await measureInteractionPhase(options);
  return { filter, initial, initialImageRequests, interactions };
};

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<Record<string, number>>}
*/
const measureTableOnPage = async function measureTableOnPage(options) {
  const { filter, initial, initialImageRequests, interactions } =
    await measureTablePhases(options);
  return {
    ...initial,
    ...filter,
    ...interactions,
    initialImageRequests,
  };
};

/**
@param {{ readonly baseUrl: string, readonly browser: import("./measure-types.js").Browser, readonly plan: FixturePlan, readonly throttleRate: number }} options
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
    const measured = await createMeasuredPage(context, throttleRate);
    return await measureTableOnPage({
      measured,
      page: measured.page,
      plan,
      tableUrl,
    });
  } finally {
    await context.close();
  }
};

/**
@param {FixtureMeasureOptions} options
@returns {Promise<Record<string, number>>}
*/
const measureFixture = async function measureFixture(options) {
  const table = await measureTableFixture(options);
  const showcase = await measureShowcasePhase(options);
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
