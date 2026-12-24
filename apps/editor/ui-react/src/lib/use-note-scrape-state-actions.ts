import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeSummaryReason,
} from "./note-scrape";
import type { Dispatch, SetStateAction } from "react";
import type { NoteFormState } from "./note-form";
import noteScrapeHelpersModule from "./note-scrape-helpers";
import type useNoteScrapeStateStoreModule from "./use-note-scrape-state-store";

interface ScrapeActionOptions {
  readonly formRef: LockedReferenceObject<NoteFormState>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
}

interface ScrapeActionContext {
  readonly conflicts: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeConflictState
  >;
  readonly details: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeDetailsState
  >;
  readonly options: ScrapeActionOptions;
  readonly summary: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeSummaryState
  >;
  readonly toast: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeToastState
  >;
}

interface ScrapedFieldValues {
  readonly fieldNames: readonly string[];
  readonly previousValues: Record<string, string>;
}

const { conflictReplacementUpdates, scrapeResultReason, selectionsFor } =
    noteScrapeHelpersModule,
  resetScrapeResultState = function resetScrapeResultState(
    context: ScrapeActionContext,
  ): void {
    context.details.setScrapeProgress({ count: 0, source: "" });
    context.summary.setScrapeSummary(undefined);
    context.summary.setScrapeUndo(undefined);
  },
  reportScrapeResultState = function reportScrapeResultState(
    context: ScrapeActionContext,
    reason: ScrapeSummaryReason = "match",
  ): void {
    context.summary.setScrapeSummary({ reason });
  },
  scrapedFieldSourceFor = function scrapedFieldSourceFor(
    context: ScrapeActionContext,
    fieldName: string,
  ): string {
    const { scrapeUndo } = context.summary;
    if (scrapeUndo && Object.hasOwn(scrapeUndo, fieldName)) {
      return context.details.scrapeProgress.source;
    }
    return "";
  },
  previousValueEntry = function previousValueEntry(
    fieldName: string,
    currentForm: NoteFormState,
  ): [string, string] {
    return [fieldName, String(currentForm[fieldName] ?? "")];
  },
  buildPreviousValues = function buildPreviousValues(
    fieldNames: readonly string[],
    currentForm: NoteFormState,
  ): Record<string, string> {
    return Object.fromEntries(
      fieldNames.map((fieldName) => previousValueEntry(fieldName, currentForm)),
    );
  },
  collectScrapedFieldValues = function collectScrapedFieldValues(
    context: ScrapeActionContext,
    updates: Readonly<Record<string, string>>,
  ): ScrapedFieldValues {
    const fieldNames = Object.keys(updates);
    if (fieldNames.length === 0) {
      return { fieldNames, previousValues: {} };
    }
    return {
      fieldNames,
      previousValues: buildPreviousValues(
        fieldNames,
        context.options.formRef.current,
      ),
    };
  },
  applyScrapedValuesToForm = function applyScrapedValuesToForm(
    context: ScrapeActionContext,
    updates: Readonly<Record<string, string>>,
  ): number {
    const { fieldNames, previousValues } = collectScrapedFieldValues(
      context,
      updates,
    );
    if (fieldNames.length === 0) {
      return 0;
    }
    context.options.setForm((current) => ({ ...current, ...updates }));
    context.summary.setScrapeUndo(
      (current: Readonly<Record<string, string>> | undefined) => {
        const nextUndo = { ...current, ...previousValues };
        return nextUndo;
      },
    );
    return fieldNames.length;
  },
  resetScrapeUndo = function resetScrapeUndo(
    context: ScrapeActionContext,
  ): void {
    context.summary.setScrapeSummary(undefined);
    context.summary.setScrapeUndo(undefined);
  },
  handleFieldEditedState = function handleFieldEditedState(
    context: ScrapeActionContext,
    fieldName: string,
  ): void {
    const { scrapeUndo } = context.summary;
    if (!scrapeUndo || !Object.hasOwn(scrapeUndo, fieldName)) {
      return;
    }
    {
      const nextUndo = { ...scrapeUndo };
      Reflect.deleteProperty(nextUndo, fieldName);
      if (Object.keys(nextUndo).length === 0) {
        resetScrapeUndo(context);
        return;
      }
      context.summary.setScrapeUndo(nextUndo);
    }
  },
  handleUndoScrapeState = function handleUndoScrapeState(
    context: ScrapeActionContext,
  ): void {
    const { scrapeUndo } = context.summary;
    if (!scrapeUndo) {
      return;
    }
    {
      const restoredValues = { ...scrapeUndo };
      context.options.setForm((current) => {
        const nextForm = { ...current, ...restoredValues };
        return nextForm;
      });
      context.summary.setScrapeUndo(undefined);
      context.summary.setScrapeSummary(undefined);
    }
  },
  openScrapeConflictOverlayState = function openScrapeConflictOverlayState(
    context: ScrapeActionContext,
    conflicts: readonly ScrapeConflict[],
  ): void {
    context.conflicts.setScrapeConflicts(conflicts);
    context.conflicts.setScrapeConflictSelections(
      selectionsFor(conflicts, "keep"),
    );
    context.conflicts.setScrapeConflictOverlayOpen(true);
  },
  closeScrapeConflictOverlayState = function closeScrapeConflictOverlayState(
    context: ScrapeActionContext,
  ): void {
    context.conflicts.setScrapeConflicts([]);
    context.conflicts.setScrapeConflictSelections({});
    context.conflicts.setScrapeConflictOverlayOpen(false);
  },
  handleScrapeConflictSelectionState =
    function handleScrapeConflictSelectionState(
      context: ScrapeActionContext,
      fieldName: string,
      decision: ConflictDecision,
    ): void {
      context.conflicts.setScrapeConflictSelections(
        (current: Readonly<Record<string, ConflictDecision>>) => {
          const nextSelections = {
            ...current,
            [fieldName]: decision,
          };
          return nextSelections;
        },
      );
    },
  handleKeepAllScrapedConflictsCurrentState =
    function handleKeepAllScrapedConflictsCurrentState(
      context: ScrapeActionContext,
    ): void {
      context.conflicts.setScrapeConflictSelections(
        selectionsFor(context.conflicts.scrapeConflicts, "keep"),
      );
    },
  handleUseAllScrapedConflictsState =
    function handleUseAllScrapedConflictsState(
      context: ScrapeActionContext,
    ): void {
      context.conflicts.setScrapeConflictSelections(
        selectionsFor(context.conflicts.scrapeConflicts, "replace"),
      );
    },
  handleApplyScrapeConflictSelectionsState =
    function handleApplyScrapeConflictSelectionsState(
      context: ScrapeActionContext,
    ): void {
      const selectedUpdates = conflictReplacementUpdates(
          context.conflicts.scrapeConflicts,
          context.conflicts.scrapeConflictSelections,
        ),
        replacedCount = applyScrapedValuesToForm(context, selectedUpdates),
        count = context.details.scrapeProgress.count + replacedCount;
      reportScrapeResultState(context, scrapeResultReason(count));
      closeScrapeConflictOverlayState(context);
    },
  handleCancelScrapeConflictsState = function handleCancelScrapeConflictsState(
    context: ScrapeActionContext,
  ): void {
    reportScrapeResultState(
      context,
      scrapeResultReason(context.details.scrapeProgress.count),
    );
    closeScrapeConflictOverlayState(context);
  },
  resetScrapeState = function resetScrapeState(
    context: ScrapeActionContext,
  ): void {
    context.toast.setScraping(false);
    context.toast.setScrapeToast(undefined);
    context.details.setScrapeDetails(undefined);
    context.conflicts.setScrapeConflicts([]);
    context.conflicts.setScrapeConflictSelections({});
    context.conflicts.setScrapeConflictOverlayOpen(false);
    resetScrapeResultState(context);
  },
  useNoteScrapeStateActionsModule = {
    applyScrapedValuesToForm,
    closeScrapeConflictOverlayState,
    handleApplyScrapeConflictSelectionsState,
    handleCancelScrapeConflictsState,
    handleFieldEditedState,
    handleKeepAllScrapedConflictsCurrentState,
    handleScrapeConflictSelectionState,
    handleUndoScrapeState,
    handleUseAllScrapedConflictsState,
    openScrapeConflictOverlayState,
    reportScrapeResultState,
    resetScrapeResultState,
    resetScrapeState,
    scrapedFieldSourceFor,
  };

export default useNoteScrapeStateActionsModule;
