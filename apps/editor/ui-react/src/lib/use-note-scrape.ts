"use no memo";

import type { Dispatch, SetStateAction } from "react";
import noteScrapeModule, { type ScrapePlan } from "./note-scrape";
import type { NoteFormState } from "./note-form";
import type NoteScrapeResultFields from "./note-scrape-result-types";
import noteScrapeHelpersModule from "./note-scrape-helpers";
import useNoteScrapeBrowser from "./use-note-scrape-browser";
import useNoteScrapeState from "./use-note-scrape-state";

interface UseNoteScrapeOptions {
  readonly formRef: LockedReferenceObject<NoteFormState>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setPendingScrapedImages: Dispatch<
    SetStateAction<Readonly<Record<string, string | undefined>>>
  >;
}

interface NoteScrapeControllerResult extends NoteScrapeResultFields {
  readonly cancelPendingBrowser: () => void;
  readonly handleAutoPopulate: (url: string) => Promise<void>;
}

type NoteScrapeState = ReturnType<typeof useNoteScrapeState>;
type NoteScrapeBrowser = ReturnType<typeof useNoteScrapeBrowser>;
type ScrapePageResult = Awaited<ReturnType<NoteScrapeBrowser["scrapePage"]>>;

interface NoteScrapeContext {
  readonly browser: NoteScrapeBrowser;
  readonly options: UseNoteScrapeOptions;
  readonly state: NoteScrapeState;
}

const {
    NO_FIELDS_MESSAGE,
    applyScrapePlanFields,
    applyScrapePlanMetadata,
    autoPopulateErrorToast,
  } = noteScrapeHelpersModule,
  { planScrapeResult } = noteScrapeModule,
  applyScrapePlanFieldUpdates = function applyScrapePlanFieldUpdates(
    plan: ScrapePlan,
    context: NoteScrapeContext,
  ): void {
    // The grading company is inferred from the URL. It stays in the form
    // Update, but it alone is not evidence that the page yielded a field.
    if (plan.pageFieldNames.length === 0) {
      context.state.showScrapeToast(NO_FIELDS_MESSAGE);
      return;
    }
    applyScrapePlanFields(plan, {
      applyScrapedValues: context.state.applyScrapedValues,
      openScrapeConflictOverlay: context.state.openScrapeConflictOverlay,
      reportScrapeResult: context.state.reportScrapeResult,
      setScrapeProgress: context.state.setScrapeProgress,
    });
  },
  applyScrapePlan = function applyScrapePlan(
    plan: ScrapePlan,
    context: NoteScrapeContext,
  ): void {
    if (Object.keys(plan.mappedUpdates).length === 0) {
      context.state.showScrapeToast(NO_FIELDS_MESSAGE);
      return;
    }

    applyScrapePlanMetadata(plan, {
      setPendingScrapedImages: context.options.setPendingScrapedImages,
      setScrapeDetails: context.state.setScrapeDetails,
    });
    applyScrapePlanFieldUpdates(plan, context);
  },
  applyScrapeResult = function applyScrapeResult(
    context: NoteScrapeContext,
    url: string,
    result: ScrapePageResult,
  ): void {
    if (!result) {
      return;
    }

    applyScrapePlan(
      planScrapeResult({
        currentForm: context.options.formRef.current,
        result,
        url: url.trim(),
      }),
      context,
    );
  },
  handleAutoPopulate = async function handleAutoPopulate(
    context: NoteScrapeContext,
    url: string,
  ): Promise<void> {
    context.state.setScraping(true);
    context.state.setScrapeToast(undefined);
    context.state.resetScrapeResult();

    try {
      const result = await context.browser.scrapePage(url.trim());
      applyScrapeResult(context, url, result);
    } catch (error) {
      context.state.showScrapeToast(autoPopulateErrorToast(error));
    }
    context.state.setScraping(false);
  },
  createNoteScrapeController = function createNoteScrapeController(
    context: NoteScrapeContext,
  ): NoteScrapeControllerResult {
    const {
      applyScrapedValues: _applyScrapedValues,
      openScrapeConflictOverlay: _openScrapeConflictOverlay,
      reportScrapeResult: _reportScrapeResult,
      resetScrapeResult: _resetScrapeResult,
      setScrapeProgress: _setScrapeProgress,
      setScrapeToast: _setScrapeToast,
      setScraping: _setScraping,
      showScrapeToast: _showScrapeToast,
      ...stateResult
    } = context.state;
    return {
      ...stateResult,
      cancelPendingBrowser: context.browser.cancelPendingBrowser,
      handleAutoPopulate: handleAutoPopulate.bind(undefined, context),
    };
  },
  useNoteScrape = function useNoteScrape(
    options: UseNoteScrapeOptions,
  ): NoteScrapeControllerResult {
    const state = useNoteScrapeState({
        formRef: options.formRef,
        setForm: options.setForm,
      }),
      browser = useNoteScrapeBrowser({
        showScrapeToast: state.showScrapeToast,
      });
    return createNoteScrapeController({ browser, options, state });
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type NoteScrapeController = ReturnType<typeof useNoteScrape>;

export default useNoteScrape;
