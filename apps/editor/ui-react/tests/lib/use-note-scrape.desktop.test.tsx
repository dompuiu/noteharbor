/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/one-var, typescript/promise-function-async, unicorn/consistent-function-scoping -- The API mock mirrors the scrape browser status and launch round trips for the hook under test. */
import { describe, expect, test, vi } from "vitest";
import createDesktopCases from "./use-note-scrape-desktop-cases";
import createScrapeSupport from "./use-note-scrape.support";
import runWithSetupModule from "../support/run-with-setup";

var { state, api, BROWSER_READY_TIMEOUT_PAST_MS } = vi.hoisted(() => {
  const state = {
      bridge: undefined as
        | {
            readonly [key: string]: unknown;
            readonly getScrapeBrowserStatus?: () => Promise<unknown>;
            readonly openScrapeBrowser?: () => Promise<unknown>;
          }
        | undefined,
      desktop: false,
    },
    api = { scrapePreview: vi.fn() },
    SCRAPE_TOAST_MS = 4000,
    BROWSER_READY_TIMEOUT_PAST_MS = 31_000;
  return { BROWSER_READY_TIMEOUT_PAST_MS, SCRAPE_TOAST_MS, api, state };
});

vi.mock("../../src/lib/app-mode", () => {
  const returnValue = {
    get default(): boolean {
      return state.desktop;
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/desktop-bridge",
  (): {
    default: { getDesktopBridge: () => Record<string, unknown> | undefined };
  } => {
    const returnValue = {
      default: {
        getDesktopBridge: (): Record<string, unknown> | undefined =>
          state.bridge,
      },
    };
    return returnValue;
  },
);

vi.mock("../../src/lib/api", () => {
  const resolveStatus = async function resolveStatus(
    method: "getScrapeBrowserStatus" | "openScrapeBrowser",
  ): Promise<unknown> {
    const handler = state.bridge?.[method];
    if (!handler) {
      return { available: true, error: undefined };
    }
    const result = await handler();
    return result;
  };
  const returnValue = {
    default: {
      getScrapeBrowserStatus: (): Promise<unknown> =>
        resolveStatus("getScrapeBrowserStatus"),
      openScrapeBrowser: (): Promise<unknown> =>
        resolveStatus("openScrapeBrowser"),
      scrapePreview: api.scrapePreview,
      scrapeTimeoutMessage: "Autopopulate timed out.",
    },
  };
  return returnValue;
});

const {
    exerciseConcurrentScrapes,
    expectScrapeToastForBridge,
    setup,
    setupTest,
  } = createScrapeSupport({ api, state }),
  desktopCases = createDesktopCases({
    api,
    browserReadyTimeoutPastMs: BROWSER_READY_TIMEOUT_PAST_MS,
    exerciseConcurrentScrapes,
    expectScrapeToastForBridge,
    setup,
    state,
  });

describe("useNoteScrape desktop failures", () => {
  test("scrapes when no desktop bridge is present", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.missingBridge);
  });

  test("reports status probe, launch, and generic launch failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.launchFailures);
  });

  test("reuses one readiness probe for concurrent scrapes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.concurrentScrapes);
  });
});

describe("useNoteScrape desktop recovery", () => {
  test("polls until the browser ready timeout", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.pollsTimeout);
  });

  test("relaunches once when scraping finds a dead CDP browser", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.relaunchOnce);
  });
});

describe("useNoteScrape desktop cleanup", () => {
  test("stops when the relaunched browser is not ready", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.stopsWhenNotReady);
  });

  test("reset clears pending scrape state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, desktopCases.resetClearsState);
  });
});
