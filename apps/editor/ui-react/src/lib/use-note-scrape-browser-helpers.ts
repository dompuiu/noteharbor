// Browser readiness, polling, and recovery helpers for note scraping.

import type ApiTypes from "../types/api";
import apiModule from "./api";
import noteScrapeBrowserModule from "./note-scrape-browser";

interface ScrapeBrowserContext {
  readonly scrapeBrowserAvailable: LockedReferenceObject<boolean>;
  readonly scrapeBrowserPollTimer: LockedReferenceObject<
    Readonly<ReturnType<typeof setTimeout>> | undefined
  >;
  readonly scrapeBrowserReadyPromise: LockedReferenceObject<
    Readonly<Promise<boolean>> | undefined
  >;
  readonly showScrapeToast: (message: string) => void;
}

interface UseScrapeBrowserResult {
  readonly cancelPendingBrowser: () => void;
  readonly scrapePage: (
    url: string,
  ) => Promise<ApiTypes.ScrapePreviewResult | undefined>;
}

const {
    SCRAPE_BROWSER_POLL_INTERVAL_MS,
    SCRAPE_BROWSER_READY_TIMEOUT_MS,
    doesReadyScrapeBrowser,
    recoverScrapeError,
    scrapePreviewWithTimeout,
  } = noteScrapeBrowserModule,
  setScrapeBrowserAvailable = function setScrapeBrowserAvailable(
    context: ScrapeBrowserContext,
    isAvailable: boolean,
  ): void {
    Reflect.set(context.scrapeBrowserAvailable, "current", isAvailable);
  },
  clearScrapeBrowserPollTimer = function clearScrapeBrowserPollTimer(
    context: ScrapeBrowserContext,
  ): void {
    const timer = context.scrapeBrowserPollTimer.current;
    if (!timer) {
      return;
    }
    clearTimeout(timer);
    Reflect.set(context.scrapeBrowserPollTimer, "current", undefined);
  },
  updateScrapeBrowserAvailability =
    async function updateScrapeBrowserAvailability(
      context: ScrapeBrowserContext,
    ): Promise<void> {
      const status = await apiModule.getScrapeBrowserStatus();
      setScrapeBrowserAvailable(context, status.available);
    },
  doesRefreshScrapeBrowserAvailability =
    async function doesRefreshScrapeBrowserAvailability(
      context: ScrapeBrowserContext,
    ): Promise<boolean> {
      try {
        await updateScrapeBrowserAvailability(context);
      } catch {
        setScrapeBrowserAvailable(context, false);
      }

      return context.scrapeBrowserAvailable.current;
    },
  waitForScrapeBrowserPoll = async function waitForScrapeBrowserPoll(
    context: ScrapeBrowserContext,
  ): Promise<void> {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, SCRAPE_BROWSER_POLL_INTERVAL_MS);
      Reflect.set(context.scrapeBrowserPollTimer, "current", timer);
    });
  },
  doesPollForScrapeBrowserAvailability =
    async function doesPollForScrapeBrowserAvailability(
      context: ScrapeBrowserContext,
      startedAt: number = Date.now(),
    ): Promise<boolean> {
      let available = await doesRefreshScrapeBrowserAvailability(context);

      if (
        available ||
        Date.now() - startedAt >= SCRAPE_BROWSER_READY_TIMEOUT_MS
      ) {
        return available;
      }
      await waitForScrapeBrowserPoll(context);
      available = await doesPollForScrapeBrowserAvailability(
        context,
        startedAt,
      );

      return available;
    },
  createReadyBrowserOptions = function createReadyBrowserOptions(
    context: ScrapeBrowserContext,
  ): Parameters<typeof doesReadyScrapeBrowser>[0] {
    return {
      clearScrapeBrowserPollTimer: clearScrapeBrowserPollTimer.bind(
        undefined,
        context,
      ),
      openScrapeBrowser: apiModule.openScrapeBrowser,
      pollForScrapeBrowserAvailability:
        doesPollForScrapeBrowserAvailability.bind(undefined, context),
      refreshScrapeBrowserAvailability:
        doesRefreshScrapeBrowserAvailability.bind(undefined, context),
      scrapeBrowserAvailable: context.scrapeBrowserAvailable,
      showScrapeToast: context.showScrapeToast,
    };
  },
  doesWaitForScrapeBrowserReady = async function doesWaitForScrapeBrowserReady(
    context: ScrapeBrowserContext,
  ): Promise<boolean> {
    try {
      return await doesReadyScrapeBrowser(createReadyBrowserOptions(context));
    } finally {
      Reflect.set(context.scrapeBrowserReadyPromise, "current", undefined);
    }
  },
  doesStartScrapeBrowserReadyPromise =
    async function doesStartScrapeBrowserReadyPromise(
      context: ScrapeBrowserContext,
    ): Promise<boolean> {
      const readyPromise = doesWaitForScrapeBrowserReady(context);
      Reflect.set(context.scrapeBrowserReadyPromise, "current", readyPromise);
      return readyPromise;
    },
  doesEnsureScrapeBrowserReady = async function doesEnsureScrapeBrowserReady(
    context: ScrapeBrowserContext,
  ): Promise<boolean> {
    const existingPromise = context.scrapeBrowserReadyPromise.current;
    if (existingPromise) {
      return existingPromise;
    }
    return doesStartScrapeBrowserReadyPromise(context);
  },
  recoverScrapeErrorForContext = async function recoverScrapeErrorForContext(
    context: ScrapeBrowserContext,
    url: string,
    scrapeError: unknown,
  ): Promise<ApiTypes.ScrapePreviewResult | undefined> {
    const result = await recoverScrapeError(url, scrapeError, {
      clearScrapeBrowserPollTimer: clearScrapeBrowserPollTimer.bind(
        undefined,
        context,
      ),
      ensureScrapeBrowserReady: doesEnsureScrapeBrowserReady.bind(
        undefined,
        context,
      ),
      scrapeBrowserAvailable: context.scrapeBrowserAvailable,
      scrapeBrowserReadyPromise: context.scrapeBrowserReadyPromise,
    });
    return result;
  },
  scrapePageForContext = async function scrapePageForContext(
    context: ScrapeBrowserContext,
    url: string,
  ): Promise<ApiTypes.ScrapePreviewResult | undefined> {
    const browserReady = await doesEnsureScrapeBrowserReady(context);
    if (!browserReady) {
      return undefined;
    }

    try {
      return await scrapePreviewWithTimeout(url);
    } catch (scrapeError) {
      // The browser may have been closed between the readiness probe and
      // The scrape (or the cached flag went stale). Relaunch once and
      // Retry so a closed Chrome reopens instead of surfacing the raw
      // CDP-unreachable error.
      return recoverScrapeErrorForContext(context, url, scrapeError);
    }
  },
  createScrapeBrowserResult = function createScrapeBrowserResult(
    context: ScrapeBrowserContext,
  ): UseScrapeBrowserResult {
    return {
      cancelPendingBrowser: clearScrapeBrowserPollTimer.bind(
        undefined,
        context,
      ),
      scrapePage: scrapePageForContext.bind(undefined, context),
    };
  },
  useNoteScrapeBrowserHelpersModule = {
    clearScrapeBrowserPollTimer,
    createScrapeBrowserResult,
    doesRefreshScrapeBrowserAvailability,
  };

export default useNoteScrapeBrowserHelpersModule;
