import { act, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type UseNoteScrapeSupportTypes from "./use-note-scrape-support-types";
import deferred from "../support/deferred";

type ScrapeSetup = UseNoteScrapeSupportTypes["ScrapeSetup"];
type ScrapeSupport = UseNoteScrapeSupportTypes["ScrapeSupport"];
type ScrapeResult = Readonly<{
  readonly current: ScrapeSetup["result"]["current"];
}>;

interface DesktopCaseState {
  readonly bridge: Readonly<Record<string, unknown>> | undefined;
  readonly desktop: boolean;
}

interface DesktopCaseApi {
  readonly scrapePreview: Readonly<{
    readonly mockRejectedValueOnce: (reason: unknown) => void;
    readonly mockResolvedValue: (value: unknown) => void;
    readonly mockResolvedValueOnce: (value: unknown) => void;
  }>;
}

interface DesktopCaseDependencies {
  readonly api: DesktopCaseApi;
  readonly browserReadyTimeoutPastMs: number;
  readonly exerciseConcurrentScrapes: ScrapeSupport["exerciseConcurrentScrapes"];
  readonly expectScrapeToastForBridge: ScrapeSupport["expectScrapeToastForBridge"];
  readonly setup: ScrapeSupport["setup"];
  readonly state: DesktopCaseState;
}

interface DesktopCases {
  readonly concurrentScrapes: () => Promise<void>;
  readonly launchFailures: () => Promise<void>;
  readonly missingBridge: () => Promise<void>;
  readonly pollsTimeout: () => Promise<void>;
  readonly relaunchOnce: () => Promise<void>;
  readonly resetClearsState: () => Promise<void>;
  readonly stopsWhenNotReady: () => Promise<void>;
}

const OK_RESULT = { images: [], scraped_data: { denomination: "1 leu" } },
  statusProbeFailureBridge = function statusProbeFailureBridge(): Record<
    string,
    unknown
  > {
    return {
      getScrapeBrowserStatus: vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce({ available: false }),
      openScrapeBrowser: vi.fn().mockResolvedValueOnce({ error: "No Chrome" }),
    };
  },
  launchFailureBridge = function launchFailureBridge(): Record<
    string,
    unknown
  > {
    return {
      getScrapeBrowserStatus: vi.fn().mockResolvedValue({ available: false }),
      openScrapeBrowser: vi
        .fn()
        .mockRejectedValueOnce(new Error("launch died")),
    };
  },
  emptyLaunchFailureBridge = function emptyLaunchFailureBridge(): Record<
    string,
    unknown
  > {
    return {
      getScrapeBrowserStatus: vi.fn().mockResolvedValue({ available: false }),
      openScrapeBrowser: vi.fn().mockRejectedValueOnce(""),
    };
  },
  pollingBridge = function pollingBridge(): Record<string, unknown> {
    return {
      getScrapeBrowserStatus: vi.fn().mockResolvedValue({ available: false }),
      openScrapeBrowser: vi.fn().mockResolvedValue({ available: false }),
    };
  },
  runAutoPopulateCase = async function runAutoPopulateCase(
    result: ScrapeResult,
  ): Promise<void> {
    await act(async () => {
      await result.current.handleAutoPopulate("https://example.com");
    });
  },
  runAutoPopulateWithTimeout = async function runAutoPopulateWithTimeout(
    result: ScrapeResult,
    timeout: number,
  ): Promise<void> {
    let pending = Promise.resolve();

    act(() => {
      pending = result.current.handleAutoPopulate("https://example.com");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(timeout);
      await pending;
    });
  },
  testMissingDesktopBridge = async function testMissingDesktopBridge(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    Reflect.set(dependencies.state, "desktop", true);
    Reflect.set(dependencies.state, "bridge", undefined);
    const { result } = dependencies.setup();

    await runAutoPopulateCase(result);

    expect(result.current.scrapeToast).toBe(
      "The desktop bridge is not available in this window.",
    );
    expect(dependencies.api.scrapePreview).not.toHaveBeenCalled();
  },
  testLaunchFailures = async function testLaunchFailures(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    Reflect.set(dependencies.state, "desktop", true);

    await dependencies.expectScrapeToastForBridge(
      statusProbeFailureBridge(),
      "No Chrome",
      true,
    );
    await dependencies.expectScrapeToastForBridge(
      launchFailureBridge(),
      "launch died",
      true,
    );
    await dependencies.expectScrapeToastForBridge(
      emptyLaunchFailureBridge(),
      "Could not open Chrome for scraping.",
    );
  },
  testConcurrentScrapes = async function testConcurrentScrapes(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    const status = deferred<{ available: boolean }>();

    Reflect.set(dependencies.state, "desktop", true);
    Reflect.set(dependencies.state, "bridge", {
      getScrapeBrowserStatus: vi.fn(async () => status.promise),
      openScrapeBrowser: vi.fn(),
    });
    dependencies.api.scrapePreview.mockResolvedValue(OK_RESULT);
    await dependencies.exerciseConcurrentScrapes(status);

    expect(dependencies.api.scrapePreview).toHaveBeenCalledTimes(2);
  },
  testPollsTimeout = async function testPollsTimeout(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    vi.useFakeTimers();
    Reflect.set(dependencies.state, "desktop", true);
    Reflect.set(dependencies.state, "bridge", pollingBridge());
    const { result } = dependencies.setup();

    await runAutoPopulateWithTimeout(
      result,
      dependencies.browserReadyTimeoutPastMs,
    );

    expect(result.current.scrapeToast).toBe(
      "Chrome opened, but remote debugging on port 9222 is not ready yet.",
    );
    expect(dependencies.api.scrapePreview).not.toHaveBeenCalled();
  },
  prepareDeadCdpScenario = function prepareDeadCdpScenario(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): ScrapeSetup {
    Reflect.set(dependencies.state, "desktop", true);
    const getScrapeBrowserStatus = vi
      .fn()
      .mockResolvedValue({ available: true });

    Reflect.set(dependencies.state, "bridge", {
      getScrapeBrowserStatus,
      openScrapeBrowser: vi.fn(),
    });
    dependencies.api.scrapePreview.mockRejectedValueOnce(
      new Error("Unable to reach the configured CDP endpoint"),
    );
    dependencies.api.scrapePreview.mockResolvedValueOnce(OK_RESULT);
    return dependencies.setup();
  },
  testRelaunchOnce = async function testRelaunchOnce(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    const { result } = prepareDeadCdpScenario(dependencies);

    await runAutoPopulateCase(result);

    expect(dependencies.api.scrapePreview).toHaveBeenCalledTimes(2);
    expect(result.current.scrapeSummary).toStrictEqual({ reason: "filled" });
  },
  prepareStoppedRelaunchScenario = function prepareStoppedRelaunchScenario(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): ScrapeSetup {
    Reflect.set(dependencies.state, "desktop", true);
    Reflect.set(dependencies.state, "bridge", {
      getScrapeBrowserStatus: vi
        .fn()
        .mockResolvedValueOnce({ available: true })
        .mockResolvedValueOnce({ available: true })
        .mockResolvedValue({ available: false }),
      openScrapeBrowser: vi
        .fn()
        .mockResolvedValue({ error: "No browser available" }),
    });
    dependencies.api.scrapePreview.mockRejectedValueOnce(
      new Error("CDP browser is unavailable"),
    );
    return dependencies.setup();
  },
  testStopsWhenNotReady = async function testStopsWhenNotReady(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    const { result } = prepareStoppedRelaunchScenario(dependencies);

    await runAutoPopulateCase(result);

    expect(result.current.scrapeToast).toBe("No browser available");

    expect(dependencies.api.scrapePreview).toHaveBeenCalledTimes(1);
  },
  testResetClearsState = async function testResetClearsState(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): Promise<void> {
    Reflect.set(dependencies.state, "desktop", true);
    Reflect.set(dependencies.state, "bridge", {
      getScrapeBrowserStatus: vi.fn().mockResolvedValue({ available: true }),
      openScrapeBrowser: vi.fn(),
    });
    dependencies.api.scrapePreview.mockResolvedValue(OK_RESULT);
    const { result } = dependencies.setup();

    await runAutoPopulateCase(result);
    act(() => {
      result.current.reset();
    });
    await waitFor(() => {
      expect(result.current.scrapeSummary).toBeUndefined();
    });
  },
  createDesktopCases = function createDesktopCases(
    dependencies: Readonly<DesktopCaseDependencies>,
  ): DesktopCases {
    return {
      concurrentScrapes: testConcurrentScrapes.bind(undefined, dependencies),
      launchFailures: testLaunchFailures.bind(undefined, dependencies),
      missingBridge: testMissingDesktopBridge.bind(undefined, dependencies),
      pollsTimeout: testPollsTimeout.bind(undefined, dependencies),
      relaunchOnce: testRelaunchOnce.bind(undefined, dependencies),
      resetClearsState: testResetClearsState.bind(undefined, dependencies),
      stopsWhenNotReady: testStopsWhenNotReady.bind(undefined, dependencies),
    };
  };

export default createDesktopCases;
