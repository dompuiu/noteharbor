/* oxlint-disable import/no-named-export, typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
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
  { errorMessage } = errorsModule,
  SCRAPE_BROWSER_POLL_INTERVAL_MS = 500,
  SCRAPE_BROWSER_READY_TIMEOUT_MS = 30_000,
  SCRAPE_NAVIGATION_TIMEOUT_MS = 45_000,
  scrapePreviewWithTimeoutSolid = async function scrapePreviewWithTimeoutSolid(
    urlSolid: string,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    return apiModule.scrapePreview(urlSolid, {
      timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
    });
  },
  doesWaitForLaunchedScrapeBrowserSolid =
    async function doesWaitForLaunchedScrapeBrowserSolid(
      optionsSolid: ScrapeBrowserOpenOptions,
    ): Promise<boolean> {
      const becameAvailableSolid =
        await optionsSolid.pollForScrapeBrowserAvailability();
      if (!becameAvailableSolid) {
        optionsSolid.showScrapeToast(
          "Chrome opened, but remote debugging on port 9222 is not ready yet.",
        );
      }
      return becameAvailableSolid;
    },
  doesApplyScrapeBrowserStatusSolid =
    async function doesApplyScrapeBrowserStatusSolid(
      optionsSolid: ScrapeBrowserOpenOptions,
      statusSolid: ScrapeBrowserStatusLike | undefined,
    ): Promise<boolean> {
      const statusErrorSolid = statusSolid?.error ?? "";
      if (statusErrorSolid) {
        optionsSolid.showScrapeToast(statusErrorSolid);
        return false;
      }
      if (statusSolid?.available === true) {
        optionsSolid.scrapeBrowserAvailable.current = true;
        return true;
      }
      return doesWaitForLaunchedScrapeBrowserSolid(optionsSolid);
    },
  doesLaunchScrapeBrowserSolid = async function doesLaunchScrapeBrowserSolid(
    optionsSolid: ScrapeBrowserOpenOptions,
  ): Promise<boolean> {
    const openBrowserSolid = function openBrowserSolid():
      | Promise<ScrapeBrowserStatusLike>
      | undefined {
      return optionsSolid.desktopBridge.openScrapeBrowser?.();
    };
    try {
      const statusSolid = await openBrowserSolid();
      return await doesApplyScrapeBrowserStatusSolid(optionsSolid, statusSolid);
    } catch (launchError) {
      optionsSolid.showScrapeToast(
        errorMessage(launchError) || "Could not open Chrome for scraping.",
      );
      return false;
    }
  },
  doesReadyScrapeBrowserSolid = async function doesReadyScrapeBrowserSolid(
    optionsSolid: ScrapeBrowserOpenOptions,
  ): Promise<boolean> {
    if (await optionsSolid.refreshScrapeBrowserAvailability()) {
      return true;
    }
    optionsSolid.clearScrapeBrowserPollTimer();
    return doesLaunchScrapeBrowserSolid(optionsSolid);
  },
  resetScrapeBrowserStateSolid = function resetScrapeBrowserStateSolid(
    optionsSolid: ScrapeRecoveryOptions,
  ): void {
    optionsSolid.scrapeBrowserAvailable.current = false;
    optionsSolid.scrapeBrowserReadyPromise.current = undefined;
    optionsSolid.clearScrapeBrowserPollTimer();
  },
  recoverScrapeErrorSolid = async function recoverScrapeErrorSolid(
    urlSolid: string,
    scrapeErrorSolid: unknown,
    optionsSolid: ScrapeRecoveryOptions,
  ): Promise<ApiTypes.ScrapePreviewResult | undefined> {
    if (
      !isCdpUnreachableError(scrapeErrorSolid) ||
      !optionsSolid.hasDesktopScrapeLauncher
    ) {
      throw scrapeErrorSolid;
    }
    resetScrapeBrowserStateSolid(optionsSolid);
    const relaunchedSolid = await optionsSolid.ensureScrapeBrowserReady();
    if (!relaunchedSolid) {
      return undefined;
    }
    return scrapePreviewWithTimeoutSolid(urlSolid);
  },
  noteScrapeBrowserModuleSolid = {
    SCRAPE_BROWSER_POLL_INTERVAL_MS,
    SCRAPE_BROWSER_READY_TIMEOUT_MS,
    doesReadyScrapeBrowser: doesReadyScrapeBrowserSolid,
    recoverScrapeError: recoverScrapeErrorSolid,
    scrapePreviewWithTimeout: scrapePreviewWithTimeoutSolid,
  };

export type { ScrapeBrowserStatusLike };
export default noteScrapeBrowserModuleSolid;
