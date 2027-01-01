/* oxlint-disable eslint/max-lines-per-function, import/no-named-export -- Named constants ride beside the module default object. */
import type ApiTypes from "../types/api";
import requestModule from "./api-request";

interface AbortControllerLike {
  readonly abort: () => void;
}

const { handleResponse, headers, isAbortError, request, wireNullable } =
    requestModule,
  SCRAPE_PREVIEW_TIMEOUT_BUFFER_MS = 5000,
  SCRAPE_NAVIGATION_TIMEOUT_MAX_MS = 120_000,
  scrapeTimeoutMessage =
    "Autopopulate timed out before the page loaded. Check the Chrome window for a " +
    "new-profile setup screen or a bot check, then try again.",
  resolveScrapeTimeoutSolid = function resolveScrapeTimeoutSolid(
    timeoutMs = 0,
  ): number | undefined {
    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      return Math.min(timeoutMs, SCRAPE_NAVIGATION_TIMEOUT_MAX_MS);
    }
    return undefined;
  },
  startScrapeAbortTimerSolid = function startScrapeAbortTimerSolid(
    timeoutMs: number | undefined,
    controllerSolid: AbortControllerLike,
  ): ReturnType<typeof setTimeout> | undefined {
    if (timeoutMs === undefined || timeoutMs === 0) {
      return undefined;
    }
    return setTimeout(() => {
      controllerSolid.abort();
    }, timeoutMs + SCRAPE_PREVIEW_TIMEOUT_BUFFER_MS);
  },
  rethrowScrapeErrorSolid = function rethrowScrapeErrorSolid(
    error: unknown,
  ): never {
    if (isAbortError(error)) {
      throw new Error(scrapeTimeoutMessage);
    }

    if (
      Error.isError(error) &&
      /timed out|timeout .*exceeded/i.test(error.message || "")
    ) {
      throw new Error(scrapeTimeoutMessage);
    }

    throw error;
  },
  requestScrapePreviewSolid = async function requestScrapePreviewSolid(
    urlSolid: string,
    timeoutMs: number | undefined,
    signalSolid: Readonly<AbortSignal>,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    const responseSolid = await request("/api/scrape/preview", {
      body: JSON.stringify({
        timeoutMs: wireNullable(timeoutMs),
        url: urlSolid,
      }),
      headers,
      method: "POST",
      signal: signalSolid,
    });

    return handleResponse<ApiTypes.ScrapePreviewResult>(responseSolid);
  },
  safeScrapePreviewSolid = async function safeScrapePreviewSolid(
    urlSolid: string,
    timeoutMs: number | undefined,
    signalSolid: Readonly<AbortSignal>,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    try {
      return await requestScrapePreviewSolid(urlSolid, timeoutMs, signalSolid);
    } catch (error) {
      return rethrowScrapeErrorSolid(error);
    }
  },
  scrapePreviewSolid = async function scrapePreviewSolid(
    urlSolid: string,
    { timeoutMs }: { readonly timeoutMs?: number } = {},
  ): Promise<ApiTypes.ScrapePreviewResult> {
    const clampedTimeoutMsSolid = resolveScrapeTimeoutSolid(timeoutMs),
      controllerSolid = new AbortController(),
      abortTimerSolid = startScrapeAbortTimerSolid(
        clampedTimeoutMsSolid,
        controllerSolid,
      );
    try {
      return await safeScrapePreviewSolid(
        urlSolid,
        clampedTimeoutMsSolid,
        controllerSolid.signal,
      );
    } finally {
      if (abortTimerSolid) {
        clearTimeout(abortTimerSolid);
      }
    }
  },
  scrapeBrowserStatusSolid =
    async function scrapeBrowserStatusSolid(): Promise<ApiTypes.ScrapeBrowserStatus> {
      const responseSolid = await request("/api/scrape/browser/status");
      return handleResponse<ApiTypes.ScrapeBrowserStatus>(responseSolid);
    },
  openScrapeBrowserSolid =
    async function openScrapeBrowserSolid(): Promise<ApiTypes.ScrapeBrowserStatus> {
      const responseSolid = await request("/api/scrape/browser/open", {
        headers,
        method: "POST",
      });
      return handleResponse<ApiTypes.ScrapeBrowserStatus>(responseSolid);
    },
  apiScrapeModuleSolid = {
    getScrapeBrowserStatus: scrapeBrowserStatusSolid,
    openScrapeBrowser: openScrapeBrowserSolid,
    scrapePreview: scrapePreviewSolid,
    scrapeTimeoutMessage,
  };

export { scrapeTimeoutMessage };
export default apiScrapeModuleSolid;
