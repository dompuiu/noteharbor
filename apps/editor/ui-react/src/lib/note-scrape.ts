import type NoteScrapeTypes from "./note-scrape-types";
import noteScrapeFieldsModule from "./note-scrape-fields";
import noteScrapePlanModule from "./note-scrape-plan";

type ConflictDecision = NoteScrapeTypes["ConflictDecision"];
type ScrapeConflict = NoteScrapeTypes["ScrapeConflict"];
type ScrapePlan = NoteScrapeTypes["ScrapePlan"];
type ScrapeProgress = NoteScrapeTypes["ScrapeProgress"];
type ScrapeSummary = NoteScrapeTypes["ScrapeSummary"];
type ScrapeSummaryReason = NoteScrapeTypes["ScrapeSummaryReason"];

const { inferGradingCompany, mapScrapedFields } = noteScrapeFieldsModule,
  {
    formatScrapeSummary,
    isCdpUnreachableError,
    pendingScrapedImagesFromPreview,
    planScrapeResult,
    resolveScrapeUpdates,
    urlHostname,
  } = noteScrapePlanModule,
  noteScrapeModule = {
    formatScrapeSummary,
    inferGradingCompany,
    isCdpUnreachableError,
    mapScrapedFields,
    pendingScrapedImagesFromPreview,
    planScrapeResult,
    resolveScrapeUpdates,
    urlHostname,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  ConflictDecision,
  ScrapeConflict,
  ScrapePlan,
  ScrapeProgress,
  ScrapeSummary,
  ScrapeSummaryReason,
};

export default noteScrapeModule;
