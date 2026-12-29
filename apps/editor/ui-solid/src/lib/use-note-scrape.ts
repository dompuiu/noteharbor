/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-duplicate-imports, eslint/no-unused-vars, eslint/one-var, eslint/sort-imports, import/no-named-export, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn-js/try-complexity -- Scrape state, conflict resolution, browser readiness, and auto populate live in one controller. */
import { createSignal, onSettled } from "solid-js";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import isDesktopRuntime from "./app-mode";
import desktopBridgeModule from "./desktop-bridge";
import errorsModule from "./errors";
import type { NoteFormState } from "./note-form";
import noteScrapeModule, {
  type ConflictDecision,
  type ScrapeConflict,
  type ScrapePlan,
  type ScrapeProgress,
  type ScrapeSummary,
  type ScrapeSummaryReason,
} from "./note-scrape";
import noteScrapeBrowserModule from "./note-scrape-browser";
import type { ScrapeBrowserStatusLike } from "./note-scrape-browser";

interface UseNoteScrapeOptions {
  readonly formRef: LockedReferenceObject<NoteFormState>;
  readonly setForm: (
    update: NoteFormState | ((current: NoteFormState) => NoteFormState),
  ) => void;
  readonly setPendingScrapedImages: (
    update:
      | Readonly<Record<string, string | undefined>>
      | ((
          current: Readonly<Record<string, string | undefined>>,
        ) => Readonly<Record<string, string | undefined>>),
  ) => void;
}
interface NoteScrapeController {
  readonly applyScrapedValues: (
    updates: Readonly<Record<string, string>>,
  ) => number;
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
  readonly openScrapeConflictOverlay: (
    conflicts: readonly ScrapeConflict[],
  ) => void;
  readonly reportScrapeResult: (reason?: ScrapeSummaryReason) => void;
  readonly reset: () => void;
  readonly resetScrapeResult: () => void;
  readonly scrapeConflictOverlayOpen: boolean;
  readonly scrapeConflictSelections: Readonly<Record<string, ConflictDecision>>;
  readonly scrapeConflicts: readonly ScrapeConflict[];
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  readonly scrapeProgress: ScrapeProgress;
  readonly scrapeSummary: ScrapeSummary | undefined;
  readonly scrapeToast: string | undefined;
  readonly scrapeUndo: Readonly<Record<string, string>> | undefined;
  readonly scrapedCount: number;
  readonly scrapedFieldSource: (fieldName: string) => string;
  readonly scraping: boolean;
  readonly setScrapeDetails: (
    update:
      | DomainTypes.JsonValue
      | undefined
      | ((
          current: DomainTypes.JsonValue | undefined,
        ) => DomainTypes.JsonValue | undefined),
  ) => void;
}

const { NO_FIELDS_MESSAGE, SCRAPE_TOAST_MS } = noteScrapeModule,
  {
    applyScrapePlanFields,
    applyScrapePlanMetadata,
    autoPopulateErrorToast,
    conflictReplacementUpdates,
    planScrapeResult,
    scrapeResultReason,
    selectionsFor,
  } = noteScrapeModule,
  { getDesktopBridge } = desktopBridgeModule,
  {
    SCRAPE_BROWSER_POLL_INTERVAL_MS,
    SCRAPE_BROWSER_READY_TIMEOUT_MS,
    doesReadyScrapeBrowser,
    recoverScrapeError,
    scrapePreviewWithTimeout,
  } = noteScrapeBrowserModule,
  { errorMessage } = errorsModule,
  useNoteScrape = function useNoteScrape(
    options: UseNoteScrapeOptions,
  ): NoteScrapeController {
    const [scraping, setScraping] = createSignal(false),
      [scrapeToast, setScrapeToast] = createSignal<string | undefined>(),
      [scrapeDetails, setScrapeDetailsSignal] = createSignal<
        DomainTypes.JsonValue | undefined
      >(),
      [scrapeProgress, setScrapeProgress] = createSignal<ScrapeProgress>({
        count: 0,
        source: "",
      }),
      [scrapeSummary, setScrapeSummary] = createSignal<
        ScrapeSummary | undefined
      >(),
      [scrapeUndo, setScrapeUndo] = createSignal<
        Readonly<Record<string, string>> | undefined
      >(),
      [scrapeConflicts, setScrapeConflicts] = createSignal<
        readonly ScrapeConflict[]
      >([]),
      [scrapeConflictSelections, setScrapeConflictSelections] = createSignal<
        Readonly<Record<string, ConflictDecision>>
      >({}),
      [scrapeConflictOverlayOpen, setScrapeConflictOverlayOpen] =
        createSignal(false),
      scrapeToastTimer: LockedReferenceObject<
        Readonly<ReturnType<typeof setTimeout>> | undefined
      > = { current: undefined },
      desktopBridge = getDesktopBridge(),
      hasDesktopScrapeLauncher = isDesktopRuntime,
      scrapeBrowserAvailable: LockedReferenceObject<boolean> = {
        current: false,
      },
      scrapeBrowserPollTimer: LockedReferenceObject<
        Readonly<ReturnType<typeof setTimeout>> | undefined
      > = { current: undefined },
      scrapeBrowserReadyPromise: LockedReferenceObject<
        Readonly<Promise<boolean>> | undefined
      > = { current: undefined },
      clearScrapeBrowserPollTimer =
        function clearScrapeBrowserPollTimer(): void {
          const timer = scrapeBrowserPollTimer.current;
          if (!timer) {
            return;
          }
          clearTimeout(timer);
          scrapeBrowserPollTimer.current = undefined;
        },
      showScrapeToast = function showScrapeToast(message: string): void {
        if (scrapeToastTimer.current) {
          clearTimeout(scrapeToastTimer.current);
        }
        setScrapeToast(message);
        scrapeToastTimer.current = setTimeout((): void => {
          setScrapeToast(undefined);
        }, SCRAPE_TOAST_MS);
      },
      updateScrapeBrowserAvailability =
        async function updateScrapeBrowserAvailability(
          bridge: NonNullable<ReturnType<typeof getDesktopBridge>>,
        ): Promise<void> {
          const status: ScrapeBrowserStatusLike | undefined =
            await bridge.getScrapeBrowserStatus?.();
          scrapeBrowserAvailable.current = Boolean(status?.available);
        },
      doesRefreshScrapeBrowserAvailability =
        async function doesRefreshScrapeBrowserAvailability(): Promise<boolean> {
          if (!desktopBridge) {
            scrapeBrowserAvailable.current = true;
            return true;
          }
          try {
            await updateScrapeBrowserAvailability(desktopBridge);
          } catch {
            scrapeBrowserAvailable.current = false;
          }
          return scrapeBrowserAvailable.current;
        },
      waitForScrapeBrowserPoll =
        async function waitForScrapeBrowserPoll(): Promise<void> {
          await new Promise<void>((resolve): void => {
            const timer = setTimeout(resolve, SCRAPE_BROWSER_POLL_INTERVAL_MS);
            scrapeBrowserPollTimer.current = timer;
          });
        },
      doesPollForScrapeBrowserAvailability =
        async function doesPollForScrapeBrowserAvailability(
          startedAt: number = Date.now(),
        ): Promise<boolean> {
          let available = await doesRefreshScrapeBrowserAvailability();
          if (
            available ||
            Date.now() - startedAt >= SCRAPE_BROWSER_READY_TIMEOUT_MS
          ) {
            return available;
          }
          await waitForScrapeBrowserPoll();
          available = await doesPollForScrapeBrowserAvailability(startedAt);
          return available;
        },
      createReadyBrowserOptions = function createReadyBrowserOptions(
        bridge: NonNullable<ReturnType<typeof getDesktopBridge>>,
      ) {
        return {
          clearScrapeBrowserPollTimer,
          desktopBridge: bridge,
          pollForScrapeBrowserAvailability:
            doesPollForScrapeBrowserAvailability,
          refreshScrapeBrowserAvailability:
            doesRefreshScrapeBrowserAvailability,
          scrapeBrowserAvailable,
          showScrapeToast,
        };
      },
      doesWaitForScrapeBrowserReady =
        async function doesWaitForScrapeBrowserReady(
          bridge: NonNullable<ReturnType<typeof getDesktopBridge>>,
        ): Promise<boolean> {
          try {
            return await doesReadyScrapeBrowser(
              createReadyBrowserOptions(bridge),
            );
          } finally {
            scrapeBrowserReadyPromise.current = undefined;
          }
        },
      doesStartScrapeBrowserReadyPromise =
        async function doesStartScrapeBrowserReadyPromise(
          bridge: NonNullable<ReturnType<typeof getDesktopBridge>>,
        ): Promise<boolean> {
          const readyPromise = doesWaitForScrapeBrowserReady(bridge);
          scrapeBrowserReadyPromise.current = readyPromise;
          return readyPromise;
        },
      doesEnsureScrapeBrowserReady =
        async function doesEnsureScrapeBrowserReady(): Promise<boolean> {
          if (!hasDesktopScrapeLauncher) {
            return true;
          }
          const existingPromise = scrapeBrowserReadyPromise.current;
          if (existingPromise) {
            return existingPromise;
          }
          if (!desktopBridge) {
            showScrapeToast(
              "The desktop bridge is not available in this window.",
            );
            return false;
          }
          return doesStartScrapeBrowserReadyPromise(desktopBridge);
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
          return recoverScrapeError(url, scrapeError, {
            clearScrapeBrowserPollTimer,
            ensureScrapeBrowserReady: doesEnsureScrapeBrowserReady,
            hasDesktopScrapeLauncher,
            scrapeBrowserAvailable,
            scrapeBrowserReadyPromise,
          });
        }
      },
      cancelPendingBrowser = function cancelPendingBrowser(): void {
        clearScrapeBrowserPollTimer();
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
      scrapedFieldSource = function scrapedFieldSource(
        fieldName: string,
      ): string {
        const undo = scrapeUndo();
        if (undo && Object.hasOwn(undo, fieldName)) {
          return scrapeProgress().source;
        }
        return "";
      },
      applyScrapedValues = function applyScrapedValues(
        updates: Readonly<Record<string, string>>,
      ): number {
        const fieldNames = Object.keys(updates);
        if (fieldNames.length === 0) {
          return 0;
        }
        const currentForm = options.formRef.current,
          previousValues = Object.fromEntries(
            fieldNames.map((fieldName) => {
              return [fieldName, String(currentForm[fieldName] ?? "")];
            }),
          );
        options.setForm((current) => ({ ...current, ...updates }));
        setScrapeUndo((current) => ({ ...current, ...previousValues }));
        return fieldNames.length;
      },
      handleFieldEdited = function handleFieldEdited(fieldName: string): void {
        const undo = scrapeUndo();
        if (!undo || !Object.hasOwn(undo, fieldName)) {
          return;
        }
        const nextUndo = { ...undo };
        Reflect.deleteProperty(nextUndo, fieldName);
        if (Object.keys(nextUndo).length === 0) {
          setScrapeSummary(undefined);
          setScrapeUndo(undefined);
          return;
        }
        setScrapeUndo(nextUndo);
      },
      handleUndoScrape = function handleUndoScrape(): void {
        const undo = scrapeUndo();
        if (!undo) {
          return;
        }
        const restoredValues = { ...undo };
        options.setForm((current) => ({ ...current, ...restoredValues }));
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
        setScrapeConflictSelections((current) => {
          return {
            ...current,
            [fieldName]: decision,
          };
        });
      },
      handleKeepAllScrapedConflictsCurrent =
        function handleKeepAllScrapedConflictsCurrent(): void {
          setScrapeConflictSelections(selectionsFor(scrapeConflicts(), "keep"));
        },
      handleUseAllScrapedConflicts =
        function handleUseAllScrapedConflicts(): void {
          setScrapeConflictSelections(
            selectionsFor(scrapeConflicts(), "replace"),
          );
        },
      handleApplyScrapeConflictSelections =
        function handleApplyScrapeConflictSelections(): void {
          const selectedUpdates = conflictReplacementUpdates(
              scrapeConflicts(),
              scrapeConflictSelections(),
            ),
            replacedCount = applyScrapedValues(selectedUpdates),
            count = scrapeProgress().count + replacedCount;
          reportScrapeResult(scrapeResultReason(count));
          closeScrapeConflictOverlay();
        },
      handleCancelScrapeConflicts =
        function handleCancelScrapeConflicts(): void {
          reportScrapeResult(scrapeResultReason(scrapeProgress().count));
          closeScrapeConflictOverlay();
        },
      reset = function reset(): void {
        setScraping(false);
        setScrapeToast(undefined);
        setScrapeDetailsSignal(undefined);
        setScrapeConflicts([]);
        setScrapeConflictSelections({});
        setScrapeConflictOverlayOpen(false);
        resetScrapeResult();
      },
      setScrapeDetails = setScrapeDetailsSignal,
      applyScrapePlan = function applyScrapePlan(
        plan: ScrapePlan,
        url: string,
      ): void {
        if (Object.keys(plan.mappedUpdates).length === 0) {
          showScrapeToast(NO_FIELDS_MESSAGE);
          return;
        }
        applyScrapePlanMetadata(plan, {
          setPendingScrapedImages: options.setPendingScrapedImages,
          setScrapeDetails: setScrapeDetailsSignal,
        });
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
        const trimmedUrl = url.trim();
        try {
          const result = await scrapePage(trimmedUrl);
          if (result) {
            applyScrapePlan(
              planScrapeResult({
                currentForm: options.formRef.current,
                result,
                url: trimmedUrl,
              }),
              trimmedUrl,
            );
          }
        } catch (error) {
          showScrapeToast(autoPopulateErrorToast(error));
        }
        setScraping(false);
      };

    onSettled((): (() => void) => {
      void doesRefreshScrapeBrowserAvailability();
      return (): void => {
        clearScrapeBrowserPollTimer();
        if (scrapeToastTimer.current) {
          clearTimeout(scrapeToastTimer.current);
        }
      };
    });

    return {
      applyScrapedValues,
      cancelPendingBrowser,
      closeScrapeConflictOverlay,
      handleApplyScrapeConflictSelections,
      handleAutoPopulate,
      handleCancelScrapeConflicts,
      handleFieldEdited,
      handleKeepAllScrapedConflictsCurrent,
      handleScrapeConflictSelection,
      handleUndoScrape,
      handleUseAllScrapedConflicts,
      openScrapeConflictOverlay,
      reportScrapeResult,
      reset,
      resetScrapeResult,
      get scrapeConflictOverlayOpen(): boolean {
        return scrapeConflictOverlayOpen();
      },
      get scrapeConflictSelections(): Readonly<
        Record<string, ConflictDecision>
      > {
        return scrapeConflictSelections();
      },
      get scrapeConflicts(): readonly ScrapeConflict[] {
        return scrapeConflicts();
      },
      get scrapeDetails(): DomainTypes.JsonValue | undefined {
        return scrapeDetails();
      },
      get scrapeProgress(): ScrapeProgress {
        return scrapeProgress();
      },
      get scrapeSummary(): ScrapeSummary | undefined {
        return scrapeSummary();
      },
      get scrapeToast(): string | undefined {
        return scrapeToast();
      },
      get scrapeUndo(): Readonly<Record<string, string>> | undefined {
        return scrapeUndo();
      },
      get scrapedCount(): number {
        return Object.keys(scrapeUndo() ?? {}).length;
      },
      scrapedFieldSource,
      get scraping(): boolean {
        return scraping();
      },
      setScrapeDetails,
    };
  };

export type { NoteScrapeController };
export default useNoteScrape;
