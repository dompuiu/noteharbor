import type { Dispatch, SetStateAction } from "react";
import noteScrapeModule, { type ScrapePlan } from "./note-scrape";
import type { NoteFormState } from "./note-form";
import type NoteScrapeResultFields from "./note-scrape-result-types";
import noteScrapeHelpersModule from "./note-scrape-helpers";
import useNoteScrapeBrowser from "./use-note-scrape-browser";
import useNoteScrapeState from "./use-note-scrape-state";

const {
    NO_FIELDS_MESSAGE,
    applyScrapePlanFields,
    applyScrapePlanMetadata,
    autoPopulateErrorToast,
  } = noteScrapeHelpersModule,
  { planScrapeResult } = noteScrapeModule,
  useNoteScrape = function useNoteScrape({
    formRef,
    setForm,
    setPendingScrapedImages,
  }: UseNoteScrapeOptions): NoteScrapeResultFields & {
    readonly cancelPendingBrowser: () => void;
    readonly handleAutoPopulate: (url: string) => Promise<void>;
  } {
    const {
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
        scrapedCount,
        scrapedFieldSource,
        scraping,
        setScrapeDetails,
        setScrapeProgress,
        setScrapeToast,
        setScraping,
        showScrapeToast,
      } = useNoteScrapeState({ formRef, setForm }),
      { cancelPendingBrowser, scrapePage } = useNoteScrapeBrowser({
        showScrapeToast,
      }),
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
      };

    return {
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
      reset,
      scrapeConflictOverlayOpen,
      scrapeConflictSelections,
      scrapeConflicts,
      scrapeDetails,
      scrapeProgress,
      scrapeSummary,
      scrapeToast,
      scrapeUndo,
      scrapedCount,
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

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type NoteScrapeController = ReturnType<typeof useNoteScrape>;

export default useNoteScrape;
