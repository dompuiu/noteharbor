// State, form edits, undo, and conflict selection for the note scrape hook.

import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeProgress,
  ScrapeSummary,
  ScrapeSummaryReason,
} from "./note-scrape";
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type { NoteFormState } from "./note-form";
import type NoteScrapeResultFields from "./note-scrape-result-types";
import noteScrapeHelpersModule from "./note-scrape-helpers";

interface UseNoteScrapeStateOptions {
  readonly formRef: LockedReferenceObject<NoteFormState>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
}

interface UseNoteScrapeStateResult extends NoteScrapeResultFields {
  readonly applyScrapedValues: (
    updates: Readonly<Record<string, string>>,
  ) => number;
  readonly openScrapeConflictOverlay: (
    conflicts: readonly ScrapeConflict[],
  ) => void;
  readonly reportScrapeResult: (reason?: ScrapeSummaryReason) => void;
  readonly resetScrapeResult: () => void;
  readonly setScrapeProgress: Dispatch<SetStateAction<ScrapeProgress>>;
  readonly setScrapeToast: Dispatch<SetStateAction<string | undefined>>;
  readonly setScraping: Dispatch<SetStateAction<boolean>>;
  readonly showScrapeToast: (message: string) => void;
}

const {
    SCRAPE_TOAST_MS,
    conflictReplacementUpdates,
    scrapeResultReason,
    selectionsFor,
  } = noteScrapeHelpersModule,
  useNoteScrapeState = function useNoteScrapeState({
    formRef,
    setForm,
  }: UseNoteScrapeStateOptions): UseNoteScrapeStateResult {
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

    useEffect(() => {
      const returnValue = (): void => {
        if (scrapeToastTimer.current) {
          clearTimeout(scrapeToastTimer.current);
        }
      };
      return returnValue;
    }, []);

    return {
      applyScrapedValues,
      closeScrapeConflictOverlay,
      handleApplyScrapeConflictSelections,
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
      setScrapeProgress,
      setScrapeToast,
      setScraping,
      showScrapeToast,
    };
  };

export default useNoteScrapeState;
