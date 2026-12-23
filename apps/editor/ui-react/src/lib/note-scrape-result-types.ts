import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeProgress,
  ScrapeSummary,
} from "./note-scrape";
import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

export default interface NoteScrapeResultFields {
  readonly closeScrapeConflictOverlay: () => void;
  readonly handleApplyScrapeConflictSelections: () => void;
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
  readonly setScrapeDetails: Dispatch<
    SetStateAction<DomainTypes.JsonValue | undefined>
  >;
}
