"use no memo";

import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeProgress,
  ScrapeSummary,
  ScrapeSummaryReason,
} from "./note-scrape";
import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { NoteFormState } from "./note-form";
import type NoteScrapeResultFields from "./note-scrape-result-types";
import useNoteScrapeStateActionsModule from "./use-note-scrape-state-actions";
import useNoteScrapeStateStoreModule from "./use-note-scrape-state-store";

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

interface ScrapeStateContext {
  readonly conflicts: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeConflictState
  >;
  readonly details: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeDetailsState
  >;
  readonly options: UseNoteScrapeStateOptions;
  readonly summary: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeSummaryState
  >;
  readonly toast: ReturnType<
    typeof useNoteScrapeStateStoreModule.useScrapeToastState
  >;
}

interface ScrapeActionGroupA {
  readonly applyScrapedValues: (
    updates: Readonly<Record<string, string>>,
  ) => number;
  readonly handleFieldEdited: (fieldName: string) => void;
  readonly handleUndoScrape: () => void;
  readonly reportScrapeResult: (reason?: ScrapeSummaryReason) => void;
  readonly reset: () => void;
  readonly resetScrapeResult: () => void;
  readonly scrapedFieldSource: (fieldName: string) => string;
  readonly showScrapeToast: (message: string) => void;
}

interface ScrapeOverlayActions {
  readonly closeScrapeConflictOverlay: () => void;
  readonly handleApplyScrapeConflictSelections: () => void;
  readonly handleCancelScrapeConflicts: () => void;
}

interface ScrapeConflictActions {
  readonly handleKeepAllScrapedConflictsCurrent: () => void;
  readonly handleScrapeConflictSelection: (
    fieldName: string,
    decision: ConflictDecision,
  ) => void;
  readonly handleUseAllScrapedConflicts: () => void;
  readonly openScrapeConflictOverlay: (
    conflicts: readonly ScrapeConflict[],
  ) => void;
}

interface ScrapeStateValues {
  readonly scrapeConflictOverlayOpen: boolean;
  readonly scrapeConflictSelections: Readonly<Record<string, ConflictDecision>>;
  readonly scrapeConflicts: readonly ScrapeConflict[];
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  readonly scrapeProgress: ScrapeProgress;
  readonly scrapeSummary: ScrapeSummary | undefined;
  readonly scrapeToast: string | undefined;
  readonly scrapeUndo: Readonly<Record<string, string>> | undefined;
  readonly scrapedCount: number;
  readonly scraping: boolean;
}

interface ScrapeStateSetters {
  readonly setScrapeDetails: Dispatch<
    SetStateAction<DomainTypes.JsonValue | undefined>
  >;
  readonly setScrapeProgress: Dispatch<SetStateAction<ScrapeProgress>>;
  readonly setScrapeToast: Dispatch<SetStateAction<string | undefined>>;
  readonly setScraping: Dispatch<SetStateAction<boolean>>;
}

const {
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
  } = useNoteScrapeStateActionsModule,
  {
    useScrapeConflictState,
    useScrapeDetailsState,
    useScrapeSummaryState,
    useScrapeToastState,
  } = useNoteScrapeStateStoreModule,
  createScrapeActionGroupA = function createScrapeActionGroupA(
    context: ScrapeStateContext,
  ): ScrapeActionGroupA {
    return {
      applyScrapedValues: applyScrapedValuesToForm.bind(undefined, context),
      handleFieldEdited: handleFieldEditedState.bind(undefined, context),
      handleUndoScrape: handleUndoScrapeState.bind(undefined, context),
      reportScrapeResult: reportScrapeResultState.bind(undefined, context),
      reset: resetScrapeState.bind(undefined, context),
      resetScrapeResult: resetScrapeResultState.bind(undefined, context),
      scrapedFieldSource: scrapedFieldSourceFor.bind(undefined, context),
      showScrapeToast: context.toast.showScrapeToast,
    };
  },
  createScrapeOverlayActions = function createScrapeOverlayActions(
    context: ScrapeStateContext,
  ): ScrapeOverlayActions {
    return {
      closeScrapeConflictOverlay: closeScrapeConflictOverlayState.bind(
        undefined,
        context,
      ),
      handleApplyScrapeConflictSelections:
        handleApplyScrapeConflictSelectionsState.bind(undefined, context),
      handleCancelScrapeConflicts: handleCancelScrapeConflictsState.bind(
        undefined,
        context,
      ),
    };
  },
  createScrapeConflictActions = function createScrapeConflictActions(
    context: ScrapeStateContext,
  ): ScrapeConflictActions {
    return {
      handleKeepAllScrapedConflictsCurrent:
        handleKeepAllScrapedConflictsCurrentState.bind(undefined, context),
      handleScrapeConflictSelection: handleScrapeConflictSelectionState.bind(
        undefined,
        context,
      ),
      handleUseAllScrapedConflicts: handleUseAllScrapedConflictsState.bind(
        undefined,
        context,
      ),
      openScrapeConflictOverlay: openScrapeConflictOverlayState.bind(
        undefined,
        context,
      ),
    };
  },
  buildScrapeStateValues = function buildScrapeStateValues(
    context: ScrapeStateContext,
  ): ScrapeStateValues {
    return {
      scrapeConflictOverlayOpen: context.conflicts.scrapeConflictOverlayOpen,
      scrapeConflictSelections: context.conflicts.scrapeConflictSelections,
      scrapeConflicts: context.conflicts.scrapeConflicts,
      scrapeDetails: context.details.scrapeDetails,
      scrapeProgress: context.details.scrapeProgress,
      scrapeSummary: context.summary.scrapeSummary,
      scrapeToast: context.toast.scrapeToast,
      scrapeUndo: context.summary.scrapeUndo,
      scrapedCount: Object.keys(context.summary.scrapeUndo ?? {}).length,
      scraping: context.toast.scraping,
    };
  },
  buildScrapeStateSetters = function buildScrapeStateSetters(
    context: ScrapeStateContext,
  ): ScrapeStateSetters {
    return {
      setScrapeDetails: context.details.setScrapeDetails,
      setScrapeProgress: context.details.setScrapeProgress,
      setScrapeToast: context.toast.setScrapeToast,
      setScraping: context.toast.setScraping,
    };
  },
  buildScrapeStateResult = function buildScrapeStateResult(
    context: ScrapeStateContext,
  ): UseNoteScrapeStateResult {
    return {
      ...buildScrapeStateValues(context),
      ...buildScrapeStateSetters(context),
      ...createScrapeActionGroupA(context),
      ...createScrapeOverlayActions(context),
      ...createScrapeConflictActions(context),
    };
  },
  useNoteScrapeState = function useNoteScrapeState(
    options: UseNoteScrapeStateOptions,
  ): UseNoteScrapeStateResult {
    const toast = useScrapeToastState(),
      details = useScrapeDetailsState(),
      summary = useScrapeSummaryState(),
      conflicts = useScrapeConflictState(),
      context: ScrapeStateContext = {
        conflicts,
        details,
        options,
        summary,
        toast,
      };
    return buildScrapeStateResult(context);
  };

export default useNoteScrapeState;
