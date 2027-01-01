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
  resolveScrapeTimeout = function resolveScrapeTimeout(
    timeoutMs = 0,
  ): number | undefined {
    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      return Math.min(timeoutMs, SCRAPE_NAVIGATION_TIMEOUT_MAX_MS);
    }
    return undefined;
  },
  startScrapeAbortTimer = function startScrapeAbortTimer(
    timeoutMs: number | undefined,
    controller: AbortControllerLike,
  ): ReturnType<typeof setTimeout> | undefined {
    if (timeoutMs === undefined || timeoutMs === 0) {
      return undefined;
    }
    return setTimeout(() => {
      controller.abort();
    }, timeoutMs + SCRAPE_PREVIEW_TIMEOUT_BUFFER_MS);
  },
  rethrowScrapeError = function rethrowScrapeError(error: unknown): never {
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
  requestScrapePreview = async function requestScrapePreview(
    url: string,
    timeoutMs: number | undefined,
    signal: Readonly<AbortSignal>,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    const response = await request("/api/scrape/preview", {
      body: JSON.stringify({
        timeoutMs: wireNullable(timeoutMs),
        url,
      }),
      headers,
      method: "POST",
      signal,
    });

    return handleResponse<ApiTypes.ScrapePreviewResult>(response);
  },
  safeScrapePreview = async function safeScrapePreview(
    url: string,
    timeoutMs: number | undefined,
    signal: Readonly<AbortSignal>,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    try {
      return await requestScrapePreview(url, timeoutMs, signal);
    } catch (error) {
      rethrowScrapeError(error);
      throw error;
    }
  },
  scrapePreview = async function scrapePreview(
    url: string,
    { timeoutMs }: { readonly timeoutMs?: number } = {},
  ): Promise<ApiTypes.ScrapePreviewResult> {
    const clampedTimeoutMs = resolveScrapeTimeout(timeoutMs),
      controller = new AbortController(),
      abortTimer = startScrapeAbortTimer(clampedTimeoutMs, controller);
    try {
      return await safeScrapePreview(url, clampedTimeoutMs, controller.signal);
    } finally {
      if (abortTimer) {
        clearTimeout(abortTimer);
      }
    }
  },
  scrapeBrowserStatus =
    async function scrapeBrowserStatus(): Promise<ApiTypes.ScrapeBrowserStatus> {
      const response = await request("/api/scrape/browser/status");
      return handleResponse<ApiTypes.ScrapeBrowserStatus>(response);
    },
  openScrapeBrowser =
    async function openScrapeBrowser(): Promise<ApiTypes.ScrapeBrowserStatus> {
      const response = await request("/api/scrape/browser/open", {
        headers,
        method: "POST",
      });
      return handleResponse<ApiTypes.ScrapeBrowserStatus>(response);
    },
  apiScrapeModule = {
    getScrapeBrowserStatus: scrapeBrowserStatus,
    openScrapeBrowser,
    scrapePreview,
    scrapeTimeoutMessage,
  };

export default apiScrapeModule;
