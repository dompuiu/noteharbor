// Scrape browser readiness, polling, and retry state for the note scrape hook.

"use no memo";

import { useEffect, useEffectEvent, useRef } from "react";
import type ApiTypes from "../types/api";
import desktopBridgeModule from "./desktop-bridge";
import isDesktopRuntime from "./app-mode";
import useNoteScrapeBrowserHelpersModule from "./use-note-scrape-browser-helpers";

interface UseNoteScrapeBrowserOptions {
  readonly showScrapeToast: (message: string) => void;
}

interface UseNoteScrapeBrowserResult {
  readonly cancelPendingBrowser: () => void;
  readonly scrapePage: (
    url: string,
  ) => Promise<ApiTypes.ScrapePreviewResult | undefined>;
}

type ScrapeBrowserContext = Parameters<
  typeof useNoteScrapeBrowserHelpersModule.doesRefreshScrapeBrowserAvailability
>[0];

const {
    clearScrapeBrowserPollTimer,
    createScrapeBrowserResult,
    doesRefreshScrapeBrowserAvailability,
  } = useNoteScrapeBrowserHelpersModule,
  { getDesktopBridge } = desktopBridgeModule,
  useScrapeBrowserContext = function useScrapeBrowserContext(
    showScrapeToast: (message: string) => void,
  ): ScrapeBrowserContext {
    const scrapeBrowserPollTimer = useRef<
        ReturnType<typeof setTimeout> | undefined
      >(undefined),
      scrapeBrowserReadyPromise = useRef<Promise<boolean> | undefined>(
        undefined,
      ),
      scrapeBrowserAvailable = useRef(false);
    return {
      desktopBridge: getDesktopBridge(),
      hasDesktopScrapeLauncher: isDesktopRuntime,
      scrapeBrowserAvailable,
      scrapeBrowserPollTimer,
      scrapeBrowserReadyPromise,
      showScrapeToast,
    };
  },
  useScrapeBrowserEffects = function useScrapeBrowserEffects(
    context: ScrapeBrowserContext,
  ): void {
    const probeScrapeBrowser = useEffectEvent(() => {
        void doesRefreshScrapeBrowserAvailability(context);
      }),
      cleanupScrapeBrowser = useEffectEvent(() => {
        clearScrapeBrowserPollTimer(context);
      });

    useEffect(() => {
      probeScrapeBrowser();
      const returnValue = (): void => {
        cleanupScrapeBrowser();
      };
      return returnValue;
    }, []);
  },
  useNoteScrapeBrowser = function useNoteScrapeBrowser({
    showScrapeToast,
  }: UseNoteScrapeBrowserOptions): UseNoteScrapeBrowserResult {
    const context = useScrapeBrowserContext(showScrapeToast);
    useScrapeBrowserEffects(context);
    return createScrapeBrowserResult(context);
  };

export default useNoteScrapeBrowser;
