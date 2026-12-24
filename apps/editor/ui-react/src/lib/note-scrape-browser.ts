// Browser launch, polling, timeout, and recovery helpers for note scraping.

import type ApiTypes from "../types/api";
import apiModule from "./api";
import errorsModule from "./errors";
import noteScrapeModule from "./note-scrape";

interface ScrapeBrowserStatusLike {
  readonly available: boolean;
  readonly error: string | undefined;
}

interface ScrapeBrowserOpenOptions {
  readonly clearScrapeBrowserPollTimer: () => void;
  readonly desktopBridge: {
    readonly openScrapeBrowser?: () => Promise<ScrapeBrowserStatusLike>;
  };
  readonly pollForScrapeBrowserAvailability: () => Promise<boolean>;
  readonly refreshScrapeBrowserAvailability: () => Promise<boolean>;
  readonly scrapeBrowserAvailable: LockedReferenceObject<boolean>;
  readonly showScrapeToast: (message: string) => void;
}

interface ScrapeRecoveryOptions {
  readonly clearScrapeBrowserPollTimer: () => void;
  readonly ensureScrapeBrowserReady: () => Promise<boolean>;
  readonly hasDesktopScrapeLauncher: boolean;
  readonly scrapeBrowserAvailable: LockedReferenceObject<boolean>;
  readonly scrapeBrowserReadyPromise: LockedReferenceObject<
    Readonly<Promise<boolean>> | undefined
  >;
}

const { isCdpUnreachableError } = noteScrapeModule,
  { scrapePreview } = apiModule,
  { errorMessage } = errorsModule,
  SCRAPE_BROWSER_POLL_INTERVAL_MS = 500,
  SCRAPE_BROWSER_READY_TIMEOUT_MS = 30_000,
  // Keep in sync with DEFAULT_NAVIGATION_TIMEOUT_MS in server-rust/src/scrape/urls.rs.
  SCRAPE_NAVIGATION_TIMEOUT_MS = 45_000,
  scrapePreviewWithTimeout = async function scrapePreviewWithTimeout(
    url: string,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    return scrapePreview(url, { timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS });
  },
  doesWaitForLaunchedScrapeBrowser =
    async function doesWaitForLaunchedScrapeBrowser(
      options: ScrapeBrowserOpenOptions,
    ): Promise<boolean> {
      const becameAvailable = await options.pollForScrapeBrowserAvailability();

      if (!becameAvailable) {
        options.showScrapeToast(
          "Chrome opened, but remote debugging on port 9222 is not ready yet.",
        );
      }

      return becameAvailable;
    },
  doesApplyScrapeBrowserStatus = async function doesApplyScrapeBrowserStatus(
    options: ScrapeBrowserOpenOptions,
    status: ScrapeBrowserStatusLike | undefined,
  ): Promise<boolean> {
    const statusError = status?.error ?? "";

    if (statusError) {
      options.showScrapeToast(statusError);
      return false;
    }

    if (status?.available === true) {
      Reflect.set(options.scrapeBrowserAvailable, "current", true);
      return true;
    }

    return doesWaitForLaunchedScrapeBrowser(options);
  },
  doesLaunchScrapeBrowser = async function doesLaunchScrapeBrowser(
    options: ScrapeBrowserOpenOptions,
  ): Promise<boolean> {
    const openBrowser = function openBrowser():
      | Promise<ScrapeBrowserStatusLike>
      | undefined {
      return options.desktopBridge.openScrapeBrowser?.();
    };

    try {
      const status = await openBrowser();

      return await doesApplyScrapeBrowserStatus(options, status);
    } catch (launchError) {
      options.showScrapeToast(
        errorMessage(launchError) || "Could not open Chrome for scraping.",
      );
      return false;
    }
  },
  doesReadyScrapeBrowser = async function doesReadyScrapeBrowser(
    options: ScrapeBrowserOpenOptions,
  ): Promise<boolean> {
    if (await options.refreshScrapeBrowserAvailability()) {
      return true;
    }

    options.clearScrapeBrowserPollTimer();

    return doesLaunchScrapeBrowser(options);
  },
  resetScrapeBrowserState = function resetScrapeBrowserState(
    options: ScrapeRecoveryOptions,
  ): void {
    Reflect.set(options.scrapeBrowserAvailable, "current", false);
    Reflect.set(options.scrapeBrowserReadyPromise, "current", undefined);
    options.clearScrapeBrowserPollTimer();
  },
  recoverScrapeError = async function recoverScrapeError(
    url: string,
    scrapeError: unknown,
    options: ScrapeRecoveryOptions,
  ): Promise<ApiTypes.ScrapePreviewResult | undefined> {
    if (
      !isCdpUnreachableError(scrapeError) ||
      !options.hasDesktopScrapeLauncher
    ) {
      throw scrapeError;
    }

    resetScrapeBrowserState(options);
    const relaunched = await options.ensureScrapeBrowserReady();

    if (!relaunched) {
      return undefined;
    }
    return scrapePreviewWithTimeout(url);
  },
  noteScrapeBrowserModule = {
    SCRAPE_BROWSER_POLL_INTERVAL_MS,
    SCRAPE_BROWSER_READY_TIMEOUT_MS,
    doesReadyScrapeBrowser,
    recoverScrapeError,
    scrapePreviewWithTimeout,
  };

export default noteScrapeBrowserModule;
