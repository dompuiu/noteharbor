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
import measurePhasesModule from "./measure-phases.js";
import measureShowcaseModule from "./measure-showcase.js";

/** @typedef {import("./measure-types.js").FixtureMeasureOptions} FixtureMeasureOptions */
/** @typedef {import("./measure-types.js").FixturePlan} FixturePlan */
/** @typedef {import("./measure-types.js").MeasuredPage} MeasuredPage */
/** @typedef {import("./measure-types.js").Page} Page */
/** @typedef {import("./runner-types.js").PhaseResult} PhaseResult */

const { createContext, createMeasuredPage, launchBrowser } =
    measureBrowserModule,
  { measureInteractionPhase } = measureInteractionsModule,
  { measureFilterPhase, measureInitialLoad } = measureLoadModule,
  { TABLE_PHASE_NAMES, capturePhase, failedPhases, mergePhaseMetrics } =
    measurePhasesModule,
  { measureShowcasePhase, warmupApp } = measureShowcaseModule;

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<PhaseResult>}
*/
const measureInitialPhase = async function measureInitialPhase(options) {
  return capturePhase("initial-load", async () => {
    const initial = await measureInitialLoad(options),
      initialImageRequests = options.measured.imageRequests.length;
    options.measured.imageRequests.length = 0;
    return { ...initial, initialImageRequests };
  });
};

/**
@param {PhaseResult} initialPhase
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan }} options
@returns {Promise<PhaseResult>}
*/
const measureFilterPhaseAfter = async function measureFilterPhaseAfter(
  initialPhase,
  options,
) {
  if (initialPhase.metrics === undefined) {
    return { error: "skipped because initial-load failed", name: "filter" };
  }
  return capturePhase("filter", async () => {
    const metrics = await measureFilterPhase(options.page, options.plan);
    options.measured.imageRequests.length = 0;
    return metrics;
  });
};

/**
@param {{ readonly measured: MeasuredPage, readonly page: Page, readonly plan: FixturePlan, readonly tableUrl: string }} options
@returns {Promise<{ readonly metrics: Record<string, number>, readonly phases: readonly PhaseResult[] }>}
*/
const measureTablePhases = async function measureTablePhases(options) {
  const initialPhase = await measureInitialPhase(options),
    filterPhase = await measureFilterPhaseAfter(initialPhase, options),
    interactions = await measureInteractionPhase(options),
    phases = [initialPhase, filterPhase, ...interactions.phases];
  return { metrics: mergePhaseMetrics(phases), phases };
};

/**
@param {{ readonly baseUrl: string, readonly browser: import("./measure-types.js").Browser, readonly plan: FixturePlan, readonly throttleRate: number }} options
@returns {Promise<{ readonly metrics: Record<string, number>, readonly phases: readonly PhaseResult[] }>}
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
    return await measureTablePhases({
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
@returns {Promise<{ readonly metrics: Record<string, number>, readonly phases: readonly PhaseResult[] }>}
*/
const measureTableSafe = async function measureTableSafe(options) {
  try {
    return await measureTableFixture(options);
  } catch (error) {
    return {
      metrics: {},
      phases: failedPhases(TABLE_PHASE_NAMES, error),
    };
  }
};

/**
@param {FixtureMeasureOptions} options
@returns {Promise<{ readonly metrics: Record<string, number>, readonly phases: readonly PhaseResult[] }>}
*/
const measureFixturePhases = async function measureFixturePhases(options) {
  const table = await measureTableSafe(options),
    showcasePhase = await capturePhase("showcase", async () =>
      measureShowcasePhase(options),
    ),
    phases = [...table.phases, showcasePhase];
  return { metrics: mergePhaseMetrics(phases), phases };
};

/**
@param {FixtureMeasureOptions} options
@returns {Promise<Record<string, number>>}
*/
const measureFixture = async function measureFixture(options) {
  const result = await measureFixturePhases(options),
    failed = result.phases.find((phase) => phase.error !== undefined);
  if (failed !== undefined) {
    throw new Error(`${failed.name} phase failed: ${failed.error}`);
  }
  return result.metrics;
};

const measureModule = {
  launchBrowser,
  measureFixture,
  measureFixturePhases,
  warmupApp,
};

export default measureModule;
