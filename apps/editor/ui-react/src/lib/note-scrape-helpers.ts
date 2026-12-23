// Pure scrape plan, conflict, and error helpers for the note scrape hook.

import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapePlan,
  ScrapeProgress,
  ScrapeSummaryReason,
} from "./note-scrape";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import errorsModule from "./errors";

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

const { scrapeTimeoutMessage } = apiModule,
  { errorMessage } = errorsModule,
  EMPTY_SCRAPE_DETAIL_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  SCRAPE_TOAST_MS = 4000,
  NO_FIELDS_MESSAGE =
    "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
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
  noteScrapeHelpersModule = {
    NO_FIELDS_MESSAGE,
    SCRAPE_TOAST_MS,
    applyScrapePlanFields,
    applyScrapePlanMetadata,
    autoPopulateErrorToast,
    conflictReplacementUpdates,
    scrapePlanReason,
    scrapeResultReason,
    selectionsFor,
  };

export default noteScrapeHelpersModule;
