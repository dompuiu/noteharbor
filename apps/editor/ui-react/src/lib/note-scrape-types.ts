import type DomainTypes from "../types/domain";
import type { NoteFormState } from "./note-form";

type ConflictDecision = "keep" | "replace";
type GradingCompany = "PMG" | "PCGS" | "TQG" | undefined;
type ScrapeSummaryReason = "filled" | "match" | "kept";

interface ScrapeConflict {
  readonly fieldName: string;
  readonly label: string;
  readonly currentValue: string;
  readonly scrapedValue: string;
}

interface ScrapeProgress {
  readonly source: string;
  readonly count: number;
}

interface ScrapeSummary {
  readonly reason: ScrapeSummaryReason;
}

interface ScrapeResolution {
  readonly autoFillUpdates: Readonly<Record<string, string>>;
  readonly conflicts: readonly ScrapeConflict[];
}

interface ResolveScrapeFieldUpdateOptions {
  readonly currentForm: NoteFormState;
  readonly fieldName: string;
  readonly nextValue: string;
  readonly result: ScrapeResolution;
}

interface ScrapePlan {
  readonly autoFillUpdates: Readonly<Record<string, string>>;
  readonly conflicts: readonly ScrapeConflict[];
  readonly details: DomainTypes.JsonValue | undefined;
  readonly mappedUpdates: Readonly<Record<string, unknown>>;
  readonly pageFieldNames: readonly string[];
  readonly pendingImages: Readonly<Record<string, string | undefined>>;
  readonly source: string;
}

export default interface NoteScrapeTypes {
  readonly ConflictDecision: ConflictDecision;
  readonly GradingCompany: GradingCompany;
  readonly ResolveScrapeFieldUpdateOptions: ResolveScrapeFieldUpdateOptions;
  readonly ScrapeConflict: ScrapeConflict;
  readonly ScrapePlan: ScrapePlan;
  readonly ScrapeProgress: ScrapeProgress;
  readonly ScrapeResolution: ScrapeResolution;
  readonly ScrapeSummary: ScrapeSummary;
  readonly ScrapeSummaryReason: ScrapeSummaryReason;
}
