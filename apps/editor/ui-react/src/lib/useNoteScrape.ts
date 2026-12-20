import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { isCdpUnreachableError, planScrapeResult } from "./noteScrape";
import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeProgress,
  ScrapeSummary,
  ScrapeSummaryReason,
} from "./noteScrape";
import { scrapePreview, scrapeTimeoutMessage } from "./api";
import { getDesktopBridge } from "./desktopBridge";
import { errorMessage } from "./errors";
import { isDesktopRuntime } from "./appMode";
import type { NoteFormState } from "./noteForm";
import type { ScrapePreviewResult } from "../types/api";
import type { JsonValue } from "../types/domain";

let SCRAPE_BROWSER_POLL_INTERVAL_MS = 500,
  SCRAPE_BROWSER_READY_TIMEOUT_MS = 30_000,
  // Keep in sync with DEFAULT_NAVIGATION_TIMEOUT_MS in server-rust/src/scrape/urls.rs.
  SCRAPE_NAVIGATION_TIMEOUT_MS = 45_000,
  SCRAPE_TOAST_MS = 4000,
  NO_FIELDS_MESSAGE =
    "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.";

export const useNoteScrape = function useNoteScrape({
  formRef,
  setForm,
  setPendingScrapedImages,
}: UseNoteScrapeOptions) {
  const [scraping, setScraping] = useState(false),
    [scrapeToast, setScrapeToast] = useState<string | undefined>(undefined),
    [scrapeDetails, setScrapeDetails] = useState<JsonValue | undefined>(
      undefined,
    ),
    [scrapeConflicts, setScrapeConflicts] = useState<ScrapeConflict[]>([]),
    [scrapeConflictSelections, setScrapeConflictSelections] = useState<
      Record<string, ConflictDecision>
    >({}),
    [scrapeConflictOverlayOpen, setScrapeConflictOverlayOpen] = useState(false),
    [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress>({
      count: 0,
      source: "",
    }),
    [scrapeSummary, setScrapeSummary] = useState<ScrapeSummary | undefined>(
      undefined,
    ),
    [scrapeUndo, setScrapeUndo] = useState<Record<string, string> | undefined>(
      undefined,
    ),
    scrapeToastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined,
    ),
    scrapeBrowserPollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined,
    ),
    scrapeBrowserReadyPromise = useRef<Promise<boolean> | undefined>(undefined),
    scrapeBrowserAvailable = useRef(false),
    desktopBridge = getDesktopBridge(),
    hasDesktopScrapeLauncher = isDesktopRuntime;

  let showScrapeToast = function showScrapeToast(message: string): void {
      if (scrapeToastTimer.current) {
        clearTimeout(scrapeToastTimer.current);
      }
      setScrapeToast(message);
      scrapeToastTimer.current = setTimeout(
        () => setScrapeToast(undefined),
        SCRAPE_TOAST_MS,
      );
    },
    resetScrapeResult = function resetScrapeResult(): void {
      setScrapeProgress({ count: 0, source: "" });
      setScrapeSummary(undefined);
      setScrapeUndo(undefined);
    },
    reportScrapeResult = function reportScrapeResult(
      reason: ScrapeSummaryReason = "match",
    ): void {
      setScrapeSummary({ reason });
    },
    // The undo targets and the provenance marks are the same set: every field a
    // Scrape wrote has an entry until the user edits it or undoes the scrape.
    scrapedFieldSource = function scrapedFieldSource(
      fieldName: string,
    ): string {
      if (scrapeUndo && Object.hasOwn(scrapeUndo, fieldName)) {
        return scrapeProgress.source;
      }
      return "";
    },
    // Every value a scrape writes is recorded with the value it replaced, so the
    // Summary can undo the whole scrape in one step. The field marks live in the
    // Form, not in the saved note: provenance is for this editing session.
    applyScrapedValues = function applyScrapedValues(
      updates: Record<string, string>,
    ): number {
      const fieldNames = Object.keys(updates);

      if (fieldNames.length === 0) {
        return 0;
      }

      {
        const currentForm = formRef.current,
          previousValues: Record<string, string> = Object.fromEntries(
            fieldNames.map((fieldName) => [
              fieldName,
              String(currentForm[fieldName] ?? ""),
            ]),
          );

        setForm((current) => ({ ...current, ...updates }));
        setScrapeUndo((current) => ({ ...current, ...previousValues }));
      }

      return fieldNames.length;
    },
    handleFieldEdited = function handleFieldEdited(fieldName: string): void {
      if (!scrapeUndo || !Object.hasOwn(scrapeUndo, fieldName)) {
        return;
      }

      const nextUndo = { ...scrapeUndo };
      delete nextUndo[fieldName];

      if (Object.keys(nextUndo).length === 0) {
        setScrapeSummary(undefined);
        setScrapeUndo(undefined);
        return;
      }

      setScrapeUndo(nextUndo);
    },
    handleUndoScrape = function handleUndoScrape(): void {
      if (!scrapeUndo) {
        return;
      }

      const restoredValues = { ...scrapeUndo };
      setForm((current) => ({ ...current, ...restoredValues }));
      setScrapeUndo(undefined);
      setScrapeSummary(undefined);
    },
    selectionsFor = function selectionsFor(
      conflicts: ScrapeConflict[],
      decision: ConflictDecision,
    ): Record<string, ConflictDecision> {
      const selections: Record<string, ConflictDecision> = {};

      for (const conflict of conflicts) {
        selections[conflict.fieldName] = decision;
      }

      return selections;
    },
    openScrapeConflictOverlay = function openScrapeConflictOverlay(
      conflicts: ScrapeConflict[],
    ): void {
      setScrapeConflicts(conflicts);
      setScrapeConflictSelections(selectionsFor(conflicts, "keep"));
      setScrapeConflictOverlayOpen(true);
    },
    closeScrapeConflictOverlay = function closeScrapeConflictOverlay(): void {
      setScrapeConflicts([]);
      setScrapeConflictSelections({});
      setScrapeConflictOverlayOpen(false);
    },
    handleScrapeConflictSelection = function handleScrapeConflictSelection(
      fieldName: string,
      decision: ConflictDecision,
    ): void {
      setScrapeConflictSelections((current) => ({
        ...current,
        [fieldName]: decision,
      }));
    },
    handleKeepAllScrapedConflictsCurrent =
      function handleKeepAllScrapedConflictsCurrent(): void {
        setScrapeConflictSelections(selectionsFor(scrapeConflicts, "keep"));
      },
    handleUseAllScrapedConflicts =
      function handleUseAllScrapedConflicts(): void {
        setScrapeConflictSelections(selectionsFor(scrapeConflicts, "replace"));
      },
    handleApplyScrapeConflictSelections =
      function handleApplyScrapeConflictSelections(): void {
        const selectedUpdates: Record<string, string> = {};

        for (const conflict of scrapeConflicts) {
          if (scrapeConflictSelections[conflict.fieldName] === "replace") {
            selectedUpdates[conflict.fieldName] = conflict.scrapedValue;
          }
        }
        {
          const replacedCount = applyScrapedValues(selectedUpdates),
            count = scrapeProgress.count + replacedCount;

          let value: ScrapeSummaryReason;
          if (count) {
            value = "filled";
          } else {
            value = "kept";
          }
          reportScrapeResult(value);
        }
        closeScrapeConflictOverlay();
      },
    handleCancelScrapeConflicts = function handleCancelScrapeConflicts(): void {
      let value: ScrapeSummaryReason;
      if (scrapeProgress.count) {
        value = "filled";
      } else {
        value = "kept";
      }
      reportScrapeResult(value);
      closeScrapeConflictOverlay();
    },
    refreshScrapeBrowserAvailability =
      async function refreshScrapeBrowserAvailability(): Promise<boolean> {
        if (!desktopBridge) {
          // Web build: there is no launchable browser to wait for, so scraping
          // Proceeds against whatever CDP endpoint the server is pointed at.
          scrapeBrowserAvailable.current = true;
          return true;
        }

        try {
          const status = await desktopBridge.getScrapeBrowserStatus?.();
          scrapeBrowserAvailable.current = Boolean(status?.available);
        } catch {
          scrapeBrowserAvailable.current = false;
        }

        return scrapeBrowserAvailable.current;
      },
    clearScrapeBrowserPollTimer = function clearScrapeBrowserPollTimer(): void {
      if (scrapeBrowserPollTimer.current) {
        clearTimeout(scrapeBrowserPollTimer.current);
        scrapeBrowserPollTimer.current = undefined;
      }
    },
    pollForScrapeBrowserAvailability =
      async function pollForScrapeBrowserAvailability(
        startedAt: number = Date.now(),
      ): Promise<boolean> {
        if (await refreshScrapeBrowserAvailability()) {
          return true;
        }

        if (Date.now() - startedAt >= SCRAPE_BROWSER_READY_TIMEOUT_MS) {
          return false;
        }

        await new Promise<void>((resolve) => {
          scrapeBrowserPollTimer.current = setTimeout(
            resolve,
            SCRAPE_BROWSER_POLL_INTERVAL_MS,
          );
        });

        return pollForScrapeBrowserAvailability(startedAt);
      },
    ensureScrapeBrowserReady =
      async function ensureScrapeBrowserReady(): Promise<boolean> {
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

        const readyPromise = (async (): Promise<boolean> => {
          // Re-check against a fresh status: the cached flag can lag behind a
          // Browser that is already up (e.g. a previous launch that just finished).
          if (await refreshScrapeBrowserAvailability()) {
            return true;
          }

          clearScrapeBrowserPollTimer();

          try {
            const status = await desktopBridge.openScrapeBrowser?.(),
              statusError = status?.error ?? "";

            if (statusError) {
              showScrapeToast(statusError);
              return false;
            }

            if (status?.available) {
              scrapeBrowserAvailable.current = true;
              return true;
            }

            {
              const becameAvailable = await pollForScrapeBrowserAvailability();
              if (!becameAvailable) {
                showScrapeToast(
                  "Chrome opened, but remote debugging on port 9222 is not ready yet.",
                );
              }
              return becameAvailable;
            }
          } catch (launchError) {
            showScrapeToast(
              errorMessage(launchError) ||
                "Could not open Chrome for scraping.",
            );
            return false;
          }
        })().finally(() => {
          scrapeBrowserReadyPromise.current = undefined;
        });

        scrapeBrowserReadyPromise.current = readyPromise;

        return readyPromise;
      },
    scrapePage = async function scrapePage(
      url: string,
    ): Promise<ScrapePreviewResult | undefined> {
      const browserReady = await ensureScrapeBrowserReady();
      if (!browserReady) {
        return undefined;
      }

      try {
        return await scrapePreview(url, {
          timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
        });
      } catch (scrapeError) {
        // The browser may have been closed between the readiness probe and
        // The scrape (or the cached flag went stale). Relaunch once and
        // Retry so a closed Chrome reopens instead of surfacing the raw
        // CDP-unreachable error.
        if (!isCdpUnreachableError(scrapeError) || !hasDesktopScrapeLauncher) {
          throw scrapeError;
        }

        scrapeBrowserAvailable.current = false;
        scrapeBrowserReadyPromise.current = undefined;
        clearScrapeBrowserPollTimer();
        const relaunched = await ensureScrapeBrowserReady();
        if (!relaunched) {
          return undefined;
        }

        return scrapePreview(url, {
          timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
        });
      }
    },
    applyScrapePlan = function applyScrapePlan(
      plan: ReturnType<typeof planScrapeResult>,
    ): void {
      if (Object.keys(plan.mappedUpdates).length === 0) {
        showScrapeToast(NO_FIELDS_MESSAGE);
        return;
      }

      if (plan.details) {
        setScrapeDetails(plan.details);
      }

      setPendingScrapedImages(plan.pendingImages);

      // The grading company is inferred from the URL. It stays in the form
      // Update, but it alone is not evidence that the page yielded a field.
      if (plan.pageFieldNames.length === 0) {
        showScrapeToast(NO_FIELDS_MESSAGE);
        return;
      }

      const autoFilledCount = applyScrapedValues(plan.autoFillUpdates);

      setScrapeProgress({ count: autoFilledCount, source: plan.source });

      if (plan.conflicts.length > 0) {
        openScrapeConflictOverlay(plan.conflicts);
        return;
      }

      // A successful scrape always says what it did, even when every scraped
      // Value already matched: no fill is ever silent.
      let value: ScrapeSummaryReason;
      if (autoFilledCount) {
        value = "filled";
      } else {
        value = "match";
      }
      reportScrapeResult(value);
    },
    handleAutoPopulate = async function handleAutoPopulate(
      url: string,
    ): Promise<void> {
      setScraping(true);
      setScrapeToast(undefined);
      resetScrapeResult();

      try {
        const scrapeUrl = url.trim(),
          result = await scrapePage(scrapeUrl);

        if (result) {
          applyScrapePlan(
            planScrapeResult({
              currentForm: formRef.current,
              result,
              url: scrapeUrl,
            }),
          );
        }
      } catch (error) {
        const message = errorMessage(error) || "Scraping failed.",
          timedOut = /timed out|timeout .*exceeded/i.test(message);
        let value;
        if (timedOut) {
          value = scrapeTimeoutMessage;
        } else {
          value = message;
        }
        showScrapeToast(value);
      }
      setScraping(false);
    },
    // Pure state reset so the note form can call it while adjusting state during
    // Render for a new note; the form's load effect cleanup stops browser polls.
    reset = function reset(): void {
      setScraping(false);
      setScrapeToast(undefined);
      setScrapeDetails(undefined);
      setScrapeConflicts([]);
      setScrapeConflictSelections({});
      setScrapeConflictOverlayOpen(false);
      resetScrapeResult();
    };

  {
    const probeScrapeBrowser = useEffectEvent(() => {
      void refreshScrapeBrowserAvailability();
    });

    useEffect(() => {
      probeScrapeBrowser();
    }, []);
  }

  useEffect(
    () => () => {
      if (scrapeToastTimer.current) {
        clearTimeout(scrapeToastTimer.current);
      }
      clearScrapeBrowserPollTimer();
    },
    [],
  );

  return {
    cancelPendingBrowser: clearScrapeBrowserPollTimer,
    closeScrapeConflictOverlay,
    handleApplyScrapeConflictSelections,
    handleAutoPopulate,
    handleCancelScrapeConflicts,
    handleFieldEdited,
    handleKeepAllScrapedConflictsCurrent,
    handleScrapeConflictSelection,
    handleUndoScrape,
    handleUseAllScrapedConflicts,
    reset,
    scrapeConflictOverlayOpen,
    scrapeConflictSelections,
    scrapeConflicts,
    scrapeDetails,
    scrapeProgress,
    scrapeSummary,
    scrapeToast,
    scrapeUndo,
    scrapedCount: Object.keys(scrapeUndo ?? {}).length,
    scrapedFieldSource,
    scraping,
    setScrapeDetails,
  };
};

interface UseNoteScrapeOptions {
  formRef: MutableRefObject<NoteFormState>;
  setForm: Dispatch<SetStateAction<NoteFormState>>;
  setPendingScrapedImages: Dispatch<
    SetStateAction<Record<string, string | undefined>>
  >;
}

export type NoteScrapeController = ReturnType<typeof useNoteScrape>;
