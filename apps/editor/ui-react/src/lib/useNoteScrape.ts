import { useEffect, useRef, useState } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import {
  inferGradingCompany,
  isCdpUnreachableError,
  mapScrapedFields,
  pendingScrapedImagesFromPreview,
  resolveScrapeUpdates,
  urlHostname,
} from "./noteScrape";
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

const SCRAPE_BROWSER_POLL_INTERVAL_MS = 500;
const SCRAPE_BROWSER_READY_TIMEOUT_MS = 30000;
// Keep in sync with DEFAULT_NAVIGATION_TIMEOUT_MS in server-rust/src/scrape/urls.rs.
const SCRAPE_NAVIGATION_TIMEOUT_MS = 45000;
const NO_FIELDS_MESSAGE =
  "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.";

interface UseNoteScrapeOptions {
  formRef: MutableRefObject<NoteFormState>;
  setForm: Dispatch<SetStateAction<NoteFormState>>;
  setPendingScrapedImages: Dispatch<
    SetStateAction<Record<string, string | null | undefined>>
  >;
}

export function useNoteScrape({
  formRef,
  setForm,
  setPendingScrapedImages,
}: UseNoteScrapeOptions) {
  const [scraping, setScraping] = useState(false);
  const [scrapeToast, setScrapeToast] = useState<string | null>(null);
  const [scrapeDetails, setScrapeDetails] = useState<JsonValue | null>(null);
  const [scrapeConflicts, setScrapeConflicts] = useState<ScrapeConflict[]>([]);
  const [scrapeConflictSelections, setScrapeConflictSelections] = useState<
    Record<string, ConflictDecision>
  >({});
  const [scrapeConflictOverlayOpen, setScrapeConflictOverlayOpen] =
    useState(false);
  const [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress>({
    source: "",
    count: 0,
  });
  const [scrapeSummary, setScrapeSummary] = useState<ScrapeSummary | null>(null);
  const [scrapeUndo, setScrapeUndo] = useState<Record<string, string> | null>(
    null,
  );
  const scrapeToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrapeBrowserPollTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const scrapeBrowserReadyPromise = useRef<Promise<boolean> | null>(null);
  const scrapeBrowserAvailable = useRef(false);
  const desktopBridge = getDesktopBridge();
  const hasDesktopScrapeLauncher = isDesktopRuntime;

  function showScrapeToast(message: string): void {
    if (scrapeToastTimer.current) {
      clearTimeout(scrapeToastTimer.current);
    }
    setScrapeToast(message);
    scrapeToastTimer.current = setTimeout(() => setScrapeToast(null), 4000);
  }

  function resetScrapeResult(): void {
    setScrapeProgress({ source: "", count: 0 });
    setScrapeSummary(null);
    setScrapeUndo(null);
  }

  function reportScrapeResult(reason: ScrapeSummaryReason = "match"): void {
    setScrapeSummary({ reason });
  }

  // The undo targets and the provenance marks are the same set: every field a
  // scrape wrote has an entry until the user edits it or undoes the scrape.
  function scrapedFieldSource(fieldName: string): string {
    return scrapeUndo &&
      Object.prototype.hasOwnProperty.call(scrapeUndo, fieldName)
      ? scrapeProgress.source
      : "";
  }

  // Every value a scrape writes is recorded with the value it replaced, so the
  // summary can undo the whole scrape in one step. The field marks live in the
  // form, not in the saved note: provenance is for this editing session.
  function applyScrapedValues(updates: Record<string, string>): number {
    const fieldNames = Object.keys(updates);

    if (!fieldNames.length) {
      return 0;
    }

    const currentForm = formRef.current;
    const previousValues: Record<string, string> = Object.fromEntries(
      fieldNames.map((fieldName) => [
        fieldName,
        String(currentForm[fieldName] ?? ""),
      ]),
    );

    setForm((current) => ({ ...current, ...updates }));
    setScrapeUndo((current) => ({ ...(current ?? {}), ...previousValues }));

    return fieldNames.length;
  }

  function handleFieldEdited(fieldName: string): void {
    if (
      !scrapeUndo ||
      !Object.prototype.hasOwnProperty.call(scrapeUndo, fieldName)
    ) {
      return;
    }

    const nextUndo = { ...scrapeUndo };
    delete nextUndo[fieldName];

    if (!Object.keys(nextUndo).length) {
      setScrapeSummary(null);
      setScrapeUndo(null);
      return;
    }

    setScrapeUndo(nextUndo);
  }

  function handleUndoScrape(): void {
    if (!scrapeUndo) {
      return;
    }

    const restoredValues = { ...scrapeUndo };
    setForm((current) => ({ ...current, ...restoredValues }));
    setScrapeUndo(null);
    setScrapeSummary(null);
  }

  function openScrapeConflictOverlay(conflicts: ScrapeConflict[]): void {
    setScrapeConflicts(conflicts);
    setScrapeConflictSelections(
      conflicts.reduce<Record<string, ConflictDecision>>(
        (selections, conflict) => {
          selections[conflict.fieldName] = "keep";
          return selections;
        },
        {},
      ),
    );
    setScrapeConflictOverlayOpen(true);
  }

  function closeScrapeConflictOverlay(): void {
    setScrapeConflicts([]);
    setScrapeConflictSelections({});
    setScrapeConflictOverlayOpen(false);
  }

  function handleScrapeConflictSelection(
    fieldName: string,
    decision: ConflictDecision,
  ): void {
    setScrapeConflictSelections((current) => ({
      ...current,
      [fieldName]: decision,
    }));
  }

  function handleKeepAllScrapedConflictsCurrent(): void {
    setScrapeConflictSelections(
      scrapeConflicts.reduce<Record<string, ConflictDecision>>(
        (selections, conflict) => {
          selections[conflict.fieldName] = "keep";
          return selections;
        },
        {},
      ),
    );
  }

  function handleUseAllScrapedConflicts(): void {
    setScrapeConflictSelections(
      scrapeConflicts.reduce<Record<string, ConflictDecision>>(
        (selections, conflict) => {
          selections[conflict.fieldName] = "replace";
          return selections;
        },
        {},
      ),
    );
  }

  function handleApplyScrapeConflictSelections(): void {
    const selectedUpdates = scrapeConflicts.reduce<Record<string, string>>(
      (updates, conflict) => {
        if (scrapeConflictSelections[conflict.fieldName] === "replace") {
          updates[conflict.fieldName] = conflict.scrapedValue;
        }

        return updates;
      },
      {},
    );
    const replacedCount = applyScrapedValues(selectedUpdates);
    const count = scrapeProgress.count + replacedCount;

    reportScrapeResult(count ? "filled" : "kept");
    closeScrapeConflictOverlay();
  }

  function handleCancelScrapeConflicts(): void {
    reportScrapeResult(scrapeProgress.count ? "filled" : "kept");
    closeScrapeConflictOverlay();
  }

  async function refreshScrapeBrowserAvailability(): Promise<boolean> {
    if (!desktopBridge) {
      // Web build: there is no launchable browser to wait for, so scraping
      // proceeds against whatever CDP endpoint the server is pointed at.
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
  }

  function clearScrapeBrowserPollTimer(): void {
    if (scrapeBrowserPollTimer.current) {
      clearTimeout(scrapeBrowserPollTimer.current);
      scrapeBrowserPollTimer.current = null;
    }
  }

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
  }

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
    // and relaunches when the endpoint is gone.
    if (!desktopBridge) {
      showScrapeToast("The desktop bridge is not available in this window.");
      return false;
    }

    const readyPromise = (async (): Promise<boolean> => {
      // Re-check against a fresh status: the cached flag can lag behind a
      // browser that is already up (e.g. a previous launch that just finished).
      if (await refreshScrapeBrowserAvailability()) {
        return true;
      }

      clearScrapeBrowserPollTimer();

      try {
        const status = await desktopBridge.openScrapeBrowser?.();
        const statusError = status?.error ?? "";

        if (statusError) {
          showScrapeToast(statusError);
          return false;
        }

        if (status?.available) {
          scrapeBrowserAvailable.current = true;
          return true;
        }

        const becameAvailable = await pollForScrapeBrowserAvailability();
        if (!becameAvailable) {
          showScrapeToast(
            "Chrome opened, but remote debugging on port 9222 is not ready yet.",
          );
        }
        return becameAvailable;
      } catch (launchError) {
        showScrapeToast(
          errorMessage(launchError) || "Could not open Chrome for scraping.",
        );
        return false;
      }
    })().finally(() => {
      scrapeBrowserReadyPromise.current = null;
    });

    scrapeBrowserReadyPromise.current = readyPromise;

    return readyPromise;
  }

  async function scrapePage(url: string): Promise<ScrapePreviewResult | null> {
    const browserReady = await ensureScrapeBrowserReady();
    if (!browserReady) {
      return null;
    }

    try {
      return await scrapePreview(url, {
        timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
      });
    } catch (scrapeError) {
      // The browser may have been closed between the readiness probe and
      // the scrape (or the cached flag went stale). Relaunch once and
      // retry so a closed Chrome reopens instead of surfacing the raw
      // CDP-unreachable error.
      if (!isCdpUnreachableError(scrapeError) || !hasDesktopScrapeLauncher) {
        throw scrapeError;
      }

      scrapeBrowserAvailable.current = false;
      scrapeBrowserReadyPromise.current = null;
      clearScrapeBrowserPollTimer();
      const relaunched = await ensureScrapeBrowserReady();
      if (!relaunched) {
        return null;
      }

      return scrapePreview(url, {
        timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS,
      });
    }
  }

  async function handleAutoPopulate(url: string): Promise<void> {
    setScraping(true);
    setScrapeToast(null);
    resetScrapeResult();

    try {
      const scrapeUrl = url.trim();
      const result = await scrapePage(scrapeUrl);
      if (!result) {
        return;
      }

      const mappedUpdates = mapScrapedFields(result.scraped_data, scrapeUrl);

      if (Object.keys(mappedUpdates).length === 0) {
        showScrapeToast(NO_FIELDS_MESSAGE);
        return;
      }

      // The grading company is inferred from the URL. Keep it in the form
      // update, but it alone is not evidence that the page yielded a field.
      const pageFieldNames = Object.keys(mappedUpdates).filter(
        (fieldName) => fieldName !== "grading_company",
      );

      if (Object.keys(result.scraped_data ?? {}).length) {
        setScrapeDetails(result.scraped_data as JsonValue);
      }

      setPendingScrapedImages(pendingScrapedImagesFromPreview(result.images));

      if (pageFieldNames.length === 0) {
        showScrapeToast(NO_FIELDS_MESSAGE);
        return;
      }

      const source =
        inferGradingCompany(scrapeUrl) || urlHostname(scrapeUrl) || "the page";
      const { autoFillUpdates, conflicts } = resolveScrapeUpdates(
        formRef.current,
        mappedUpdates,
      );
      const autoFilledCount = applyScrapedValues(autoFillUpdates);

      setScrapeProgress({ source, count: autoFilledCount });

      if (conflicts.length) {
        openScrapeConflictOverlay(conflicts);
        return;
      }

      // A successful scrape always says what it did, even when every scraped
      // value already matched: no fill is ever silent.
      reportScrapeResult(autoFilledCount ? "filled" : "match");
    } catch (err) {
      const message = errorMessage(err) || "Scraping failed.";
      const timedOut = /timed out|timeout .*exceeded/i.test(message);
      showScrapeToast(timedOut ? scrapeTimeoutMessage : message);
    } finally {
      setScraping(false);
    }
  }

  function reset(): void {
    setScraping(false);
    setScrapeToast(null);
    setScrapeDetails(null);
    setScrapeConflicts([]);
    setScrapeConflictSelections({});
    setScrapeConflictOverlayOpen(false);
    resetScrapeResult();
    clearScrapeBrowserPollTimer();
  }

  useEffect(() => {
    refreshScrapeBrowserAvailability();
  }, []);

  useEffect(
    () => () => {
      if (scrapeToastTimer.current) clearTimeout(scrapeToastTimer.current);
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
    reportScrapeResult,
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
}

export type NoteScrapeController = ReturnType<typeof useNoteScrape>;
