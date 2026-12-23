import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import noteScrapeModule, {
  type ConflictDecision,
  type ScrapeConflict,
  type ScrapePlan,
  type ScrapeProgress,
  type ScrapeSummary,
  type ScrapeSummaryReason,
} from "./note-scrape";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type { NoteFormState } from "./note-form";
import apiModule from "./api";
import desktopBridgeModule from "./desktop-bridge";
import errorsModule from "./errors";
import isDesktopRuntime from "./app-mode";

const { isCdpUnreachableError, planScrapeResult } = noteScrapeModule,
  { scrapePreview, scrapeTimeoutMessage } = apiModule,
  { errorMessage } = errorsModule,
  { getDesktopBridge } = desktopBridgeModule,
  EMPTY_SCRAPE_DETAIL_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  SCRAPE_BROWSER_POLL_INTERVAL_MS = 500,
  SCRAPE_BROWSER_READY_TIMEOUT_MS = 30_000,
  // Keep in sync with DEFAULT_NAVIGATION_TIMEOUT_MS in server-rust/src/scrape/urls.rs.
  SCRAPE_NAVIGATION_TIMEOUT_MS = 45_000,
  SCRAPE_TOAST_MS = 4000,
  NO_FIELDS_MESSAGE =
    "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
  scrapePreviewWithTimeout = async function scrapePreviewWithTimeout(
    url: string,
  ): Promise<ApiTypes.ScrapePreviewResult> {
    return scrapePreview(url, { timeoutMs: SCRAPE_NAVIGATION_TIMEOUT_MS });
  },
  scrapeResultReason = function scrapeResultReason(
    count: number,
  ): ScrapeSummaryReason {
    if (count) {
      return "filled";
    }

    return "kept";
  },
  scrapePlanReason = function scrapePlanReason(
    count: number,
  ): ScrapeSummaryReason {
    if (count) {
      return "filled";
    }

    return "match";
  },
  conflictReplacementUpdates = function conflictReplacementUpdates(
    conflicts: readonly ScrapeConflict[],
    selections: Readonly<Record<string, ConflictDecision>>,
  ): Record<string, string> {
    const selectedUpdates: Record<string, string> = {};

    for (const conflict of conflicts) {
      if (selections[conflict.fieldName] === "replace") {
        selectedUpdates[conflict.fieldName] = conflict.scrapedValue;
      }
    }

    return selectedUpdates;
  },
  selectionsFor = function selectionsFor(
    conflicts: readonly ScrapeConflict[],
    decision: ConflictDecision,
  ): Record<string, ConflictDecision> {
    const selections: Record<string, ConflictDecision> = {};

    for (const conflict of conflicts) {
      selections[conflict.fieldName] = decision;
    }

    return selections;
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
  autoPopulateErrorToast = function autoPopulateErrorToast(
    error: unknown,
  ): string {
    const message = errorMessage(error) || "Scraping failed.";

    if (/timed out|timeout .*exceeded/i.test(message)) {
      return scrapeTimeoutMessage;
    }

    return message;
  },
  applyScrapePlanMetadata = function applyScrapePlanMetadata(
    plan: ScrapePlan,
    setters: ScrapePlanMetadataSetters,
  ): void {
    if (
      plan.details !== undefined &&
      plan.details !== null &&
      !EMPTY_SCRAPE_DETAIL_VALUES.has(plan.details)
    ) {
      setters.setScrapeDetails(plan.details);
    }

    setters.setPendingScrapedImages(plan.pendingImages);
  },
  applyScrapePlanFields = function applyScrapePlanFields(
    plan: ScrapePlan,
    actions: ScrapePlanActions,
  ): void {
    const autoFilledCount = actions.applyScrapedValues(plan.autoFillUpdates);

    actions.setScrapeProgress({
      count: autoFilledCount,
      source: plan.source,
    });

    if (plan.conflicts.length > 0) {
      actions.openScrapeConflictOverlay(plan.conflicts);
      return;
    }

    // A successful scrape always says what it did, even when every scraped
    // Value already matched: no fill is ever silent.
    actions.reportScrapeResult(scrapePlanReason(autoFilledCount));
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

    Reflect.set(options.scrapeBrowserAvailable, "current", false);
    Reflect.set(options.scrapeBrowserReadyPromise, "current", undefined);
    options.clearScrapeBrowserPollTimer();
    const relaunched = await options.ensureScrapeBrowserReady();

    if (!relaunched) {
      return undefined;
    }

    return scrapePreviewWithTimeout(url);
  },
  useNoteScrape = function useNoteScrape({
    formRef,
    setForm,
    setPendingScrapedImages,
  }: UseNoteScrapeOptions): {
    readonly cancelPendingBrowser: () => void;
    readonly closeScrapeConflictOverlay: () => void;
    readonly handleApplyScrapeConflictSelections: () => void;
    readonly handleAutoPopulate: (url: string) => Promise<void>;
    readonly handleCancelScrapeConflicts: () => void;
    readonly handleFieldEdited: (fieldName: string) => void;
    readonly handleKeepAllScrapedConflictsCurrent: () => void;
    readonly handleScrapeConflictSelection: (
      fieldName: string,
      decision: ConflictDecision,
    ) => void;
    readonly handleUndoScrape: () => void;
    readonly handleUseAllScrapedConflicts: () => void;
    readonly reset: () => void;
    readonly scrapeConflictOverlayOpen: boolean;
    readonly scrapeConflictSelections: Readonly<
      Record<string, ConflictDecision>
    >;
    readonly scrapeConflicts: readonly ScrapeConflict[];
    readonly scrapeDetails: DomainTypes.JsonValue | undefined;
    readonly scrapeProgress: ScrapeProgress;
    readonly scrapeSummary: ScrapeSummary | undefined;
    readonly scrapeToast: string | undefined;
    readonly scrapeUndo: Readonly<Record<string, string>> | undefined;
    readonly scrapedCount: number;
    readonly scrapedFieldSource: (fieldName: string) => string;
    readonly scraping: boolean;
    readonly setScrapeDetails: Dispatch<
      SetStateAction<DomainTypes.JsonValue | undefined>
    >;
  } {
    const [scraping, setScraping] = useState(false),
      [scrapeToast, setScrapeToast] = useState<string | undefined>(),
      [scrapeDetails, setScrapeDetails] = useState<
        DomainTypes.JsonValue | undefined
      >(),
      [scrapeConflicts, setScrapeConflicts] = useState<
        readonly ScrapeConflict[]
      >([]),
      [scrapeConflictSelections, setScrapeConflictSelections] = useState<
        Record<string, ConflictDecision>
      >({}),
      [scrapeConflictOverlayOpen, setScrapeConflictOverlayOpen] =
        useState(false),
      [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress>({
        count: 0,
        source: "",
      }),
      [scrapeSummary, setScrapeSummary] = useState<ScrapeSummary | undefined>(),
      [scrapeUndo, setScrapeUndo] = useState<
        Record<string, string> | undefined
      >(),
      scrapeToastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      scrapeBrowserPollTimer = useRef<
        ReturnType<typeof setTimeout> | undefined
      >(undefined),
      scrapeBrowserReadyPromise = useRef<Promise<boolean> | undefined>(
        undefined,
      ),
      scrapeBrowserAvailable = useRef(false),
      desktopBridge = getDesktopBridge(),
      hasDesktopScrapeLauncher = isDesktopRuntime,
      showScrapeToast = function showScrapeToast(message: string): void {
        if (scrapeToastTimer.current) {
          clearTimeout(scrapeToastTimer.current);
        }
        setScrapeToast(message);
        scrapeToastTimer.current = setTimeout(() => {
          setScrapeToast(undefined);
        }, SCRAPE_TOAST_MS);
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
        updates: Readonly<Record<string, string>>,
      ): number {
        const fieldNames = Object.keys(updates);

        if (fieldNames.length === 0) {
          return 0;
        }

        {
          const currentForm = formRef.current,
            previousValues: Record<string, string> = Object.fromEntries(
              fieldNames.map((fieldName) => {
                const returnValue: [string, string] = [
                  fieldName,
                  String(currentForm[fieldName] ?? ""),
                ];
                return returnValue;
              }),
            );

          setForm((current) => ({ ...current, ...updates }));
          setScrapeUndo(
            (current: Readonly<Record<string, string>> | undefined) => {
              const nextUndo = { ...current, ...previousValues };
              return nextUndo;
            },
          );
        }

        return fieldNames.length;
      },
      handleFieldEdited = function handleFieldEdited(fieldName: string): void {
        if (!scrapeUndo || !Object.hasOwn(scrapeUndo, fieldName)) {
          return;
        }

        const nextUndo = { ...scrapeUndo };
        Reflect.deleteProperty(nextUndo, fieldName);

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
      openScrapeConflictOverlay = function openScrapeConflictOverlay(
        conflicts: readonly ScrapeConflict[],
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
        setScrapeConflictSelections(
          (current: Readonly<Record<string, ConflictDecision>>) => {
            const returnValue = {
              ...current,
              [fieldName]: decision,
            };
            return returnValue;
          },
        );
      },
      handleKeepAllScrapedConflictsCurrent =
        function handleKeepAllScrapedConflictsCurrent(): void {
          setScrapeConflictSelections(selectionsFor(scrapeConflicts, "keep"));
        },
      handleUseAllScrapedConflicts =
        function handleUseAllScrapedConflicts(): void {
          setScrapeConflictSelections(
            selectionsFor(scrapeConflicts, "replace"),
          );
        },
      handleApplyScrapeConflictSelections =
        function handleApplyScrapeConflictSelections(): void {
          const selectedUpdates = conflictReplacementUpdates(
              scrapeConflicts,
              scrapeConflictSelections,
            ),
            replacedCount = applyScrapedValues(selectedUpdates),
            count = scrapeProgress.count + replacedCount;

          reportScrapeResult(scrapeResultReason(count));
          closeScrapeConflictOverlay();
        },
      handleCancelScrapeConflicts =
        function handleCancelScrapeConflicts(): void {
          reportScrapeResult(scrapeResultReason(scrapeProgress.count));
          closeScrapeConflictOverlay();
        },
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

          const browserOptions: ScrapeBrowserOpenOptions = {
              clearScrapeBrowserPollTimer,
              desktopBridge,
              pollForScrapeBrowserAvailability:
                doesPollForScrapeBrowserAvailability,
              refreshScrapeBrowserAvailability:
                doesRefreshScrapeBrowserAvailability,
              scrapeBrowserAvailable,
              showScrapeToast,
            },
            readyPromise =
              (async function shouldWaitForScrapeBrowser(): Promise<boolean> {
                try {
                  return await doesReadyScrapeBrowser(browserOptions);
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
      },
      applyScrapePlan = function applyScrapePlan(plan: ScrapePlan): void {
        if (Object.keys(plan.mappedUpdates).length === 0) {
          showScrapeToast(NO_FIELDS_MESSAGE);
          return;
        }

        applyScrapePlanMetadata(plan, {
          setPendingScrapedImages,
          setScrapeDetails,
        });

        // The grading company is inferred from the URL. It stays in the form
        // Update, but it alone is not evidence that the page yielded a field.
        if (plan.pageFieldNames.length === 0) {
          showScrapeToast(NO_FIELDS_MESSAGE);
          return;
        }

        applyScrapePlanFields(plan, {
          applyScrapedValues,
          openScrapeConflictOverlay,
          reportScrapeResult,
          setScrapeProgress,
        });
      },
      handleAutoPopulate = async function handleAutoPopulate(
        url: string,
      ): Promise<void> {
        setScraping(true);
        setScrapeToast(undefined);
        resetScrapeResult();

        const applyResult = function applyResult(
          result: Awaited<ReturnType<typeof scrapePage>>,
        ): void {
          if (!result) {
            return;
          }

          applyScrapePlan(
            planScrapeResult({
              currentForm: formRef.current,
              result,
              url: url.trim(),
            }),
          );
        };

        try {
          applyResult(await scrapePage(url.trim()));
        } catch (error) {
          showScrapeToast(autoPopulateErrorToast(error));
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
        void doesRefreshScrapeBrowserAvailability();
      });

      useEffect(() => {
        probeScrapeBrowser();
      }, []);
    }

    useEffect(() => {
      const returnValue = (): void => {
        if (scrapeToastTimer.current) {
          clearTimeout(scrapeToastTimer.current);
        }
        clearScrapeBrowserPollTimer();
      };
      return returnValue;
    }, []);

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
  readonly formRef: LockedReferenceObject<NoteFormState>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setPendingScrapedImages: Dispatch<
    SetStateAction<Readonly<Record<string, string | undefined>>>
  >;
}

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

interface ScrapePlanMetadataSetters {
  readonly setPendingScrapedImages: (
    images: Readonly<Record<string, string | undefined>>,
  ) => void;
  readonly setScrapeDetails: (details: DomainTypes.JsonValue) => void;
}

interface ScrapePlanActions {
  readonly applyScrapedValues: (
    updates: Readonly<Record<string, string>>,
  ) => number;
  readonly openScrapeConflictOverlay: (
    conflicts: readonly ScrapeConflict[],
  ) => void;
  readonly reportScrapeResult: (reason: ScrapeSummaryReason) => void;
  readonly setScrapeProgress: (progress: ScrapeProgress) => void;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type NoteScrapeController = ReturnType<typeof useNoteScrape>;

export default useNoteScrape;
