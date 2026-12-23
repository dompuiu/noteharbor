// Scrape browser readiness, polling, and retry state for the note scrape hook.

import { useEffect, useEffectEvent, useRef } from "react";
import type ApiTypes from "../types/api";
import desktopBridgeModule from "./desktop-bridge";
import isDesktopRuntime from "./app-mode";
import noteScrapeBrowserModule from "./note-scrape-browser";

interface UseNoteScrapeBrowserOptions {
  readonly showScrapeToast: (message: string) => void;
}

interface UseNoteScrapeBrowserResult {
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
  { getDesktopBridge } = desktopBridgeModule,
  useNoteScrapeBrowser = function useNoteScrapeBrowser({
    showScrapeToast,
  }: UseNoteScrapeBrowserOptions): UseNoteScrapeBrowserResult {
    const scrapeBrowserPollTimer = useRef<
        ReturnType<typeof setTimeout> | undefined
      >(undefined),
      scrapeBrowserReadyPromise = useRef<Promise<boolean> | undefined>(
        undefined,
      ),
      scrapeBrowserAvailable = useRef(false),
      desktopBridge = getDesktopBridge(),
      hasDesktopScrapeLauncher = isDesktopRuntime,
      doesRefreshScrapeBrowserAvailability =
        async function doesRefreshScrapeBrowserAvailability(): Promise<boolean> {
          if (!desktopBridge) {
            // Web build: there is no launchable browser to wait for, so scraping
            // Proceeds against whatever CDP endpoint the server is pointed at.
            scrapeBrowserAvailable.current = true;
            return true;
          }

          const updateAvailability =
            async function updateAvailability(): Promise<void> {
              const status = await desktopBridge.getScrapeBrowserStatus?.();
              scrapeBrowserAvailable.current = Boolean(status?.available);
            };

          try {
            await updateAvailability();
          } catch {
            scrapeBrowserAvailable.current = false;
          }

          return scrapeBrowserAvailable.current;
        },
      clearScrapeBrowserPollTimer =
        function clearScrapeBrowserPollTimer(): void {
          if (!scrapeBrowserPollTimer.current) {
            return;
          }

          clearTimeout(scrapeBrowserPollTimer.current);
          scrapeBrowserPollTimer.current = undefined;
        },
      doesPollForScrapeBrowserAvailability =
        async function doesPollForScrapeBrowserAvailability(
          startedAt: number = Date.now(),
        ): Promise<boolean> {
          let available = await doesRefreshScrapeBrowserAvailability();

          while (
            !available &&
            Date.now() - startedAt < SCRAPE_BROWSER_READY_TIMEOUT_MS
          ) {
            await new Promise<void>((resolve) => {
              scrapeBrowserPollTimer.current = setTimeout(
                resolve,
                SCRAPE_BROWSER_POLL_INTERVAL_MS,
              );
            });
            available = await doesRefreshScrapeBrowserAvailability();
          }

          return available;
        },
      doesEnsureScrapeBrowserReady =
        async function doesEnsureScrapeBrowserReady(): Promise<boolean> {
          if (!hasDesktopScrapeLauncher) {
            return true;
          }

          if (scrapeBrowserReadyPromise.current) {
            return scrapeBrowserReadyPromise.current;
          }

          // No stale-cache shortcut: a cached `available === true` can outlive the
          // Chrome process (user closed the window), so every call re-probes via
          // `refreshScrapeBrowserAvailability()` inside the shared promise below
          // And relaunches when the endpoint is gone.
          if (!desktopBridge) {
            showScrapeToast(
              "The desktop bridge is not available in this window.",
            );
            return false;
          }

          const readyPromise =
            (async function shouldWaitForScrapeBrowser(): Promise<boolean> {
              try {
                return await doesReadyScrapeBrowser({
                  clearScrapeBrowserPollTimer,
                  desktopBridge,
                  pollForScrapeBrowserAvailability:
                    doesPollForScrapeBrowserAvailability,
                  refreshScrapeBrowserAvailability:
                    doesRefreshScrapeBrowserAvailability,
                  scrapeBrowserAvailable,
                  showScrapeToast,
                });
              } finally {
                scrapeBrowserReadyPromise.current = undefined;
              }
            })();

          scrapeBrowserReadyPromise.current = readyPromise;

          return readyPromise;
        },
      scrapePage = async function scrapePage(
        url: string,
      ): Promise<ApiTypes.ScrapePreviewResult | undefined> {
        const browserReady = await doesEnsureScrapeBrowserReady();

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
          return recoverScrapeError(url, scrapeError, {
            clearScrapeBrowserPollTimer,
            ensureScrapeBrowserReady: doesEnsureScrapeBrowserReady,
            hasDesktopScrapeLauncher,
            scrapeBrowserAvailable,
            scrapeBrowserReadyPromise,
          });
        }
      };

    {
      const probeScrapeBrowser = useEffectEvent(() => {
        void doesRefreshScrapeBrowserAvailability();
      });

      useEffect(() => {
        probeScrapeBrowser();
      }, []);
    }

    useEffect(() => {
      const returnValue = (): void => {
        clearScrapeBrowserPollTimer();
      };
      return returnValue;
    }, []);

    return {
      cancelPendingBrowser: clearScrapeBrowserPollTimer,
      scrapePage,
    };
  };

export default useNoteScrapeBrowser;
