import noteFormModule, { type NoteFormState } from "./note-form";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type NoteScrapeTypes from "./note-scrape-types";
import errorsModule from "./errors";
import noteScrapeFieldsModule from "./note-scrape-fields";
import textValue from "./text";

type ResolveScrapeFieldUpdateOptions =
  NoteScrapeTypes["ResolveScrapeFieldUpdateOptions"];
type ScrapePlan = NoteScrapeTypes["ScrapePlan"];
type ScrapeResolution = NoteScrapeTypes["ScrapeResolution"];
type ScrapeSummaryReason = NoteScrapeTypes["ScrapeSummaryReason"];

interface ScrapePlanOptions {
  readonly currentForm: NoteFormState;
  readonly result: ApiTypes.ScrapePreviewResult;
  readonly url: string;
}

const { NOTE_FIELD_LABELS, isTextFieldName } = noteFormModule,
  { errorMessage } = errorsModule,
  { inferGradingCompany, mapScrapedFields } = noteScrapeFieldsModule,
  scrapeFieldLabel = function scrapeFieldLabel(fieldName: string): string {
    if (isTextFieldName(fieldName)) {
      return NOTE_FIELD_LABELS[fieldName];
    }
    return fieldName;
  },
  appendScrapeConflict = function appendScrapeConflict(
    result: ScrapeResolution,
    conflict: ScrapeResolution["conflicts"][number],
  ): void {
    Reflect.set(result, "conflicts", [...result.conflicts, conflict]);
  },
  makeScrapeConflict = function makeScrapeConflict(
    fieldName: string,
    currentValue: string,
    nextValue: string,
  ): ScrapeResolution["conflicts"][number] {
    return {
      currentValue,
      fieldName,
      label: scrapeFieldLabel(fieldName),
      scrapedValue: nextValue,
    };
  },
  resolveScrapeFieldUpdate = function resolveScrapeFieldUpdate({
    currentForm,
    fieldName,
    nextValue,
    result,
  }: ResolveScrapeFieldUpdateOptions): void {
    const currentValue = String(currentForm[fieldName] ?? "").trim();
    if (!currentValue) {
      Reflect.set(result.autoFillUpdates, fieldName, nextValue);
      return;
    }
    if (currentValue === nextValue) {
      return;
    }

    appendScrapeConflict(
      result,
      makeScrapeConflict(fieldName, currentValue, nextValue),
    );
  },
  resolveScrapeUpdates = function resolveScrapeUpdates(
    currentForm: NoteFormState,
    scrapedUpdates: Readonly<Record<string, unknown>>,
  ): ScrapeResolution {
    const result: ScrapeResolution = { autoFillUpdates: {}, conflicts: [] };

    for (const [fieldName, scrapedValue] of Object.entries(scrapedUpdates)) {
      const nextValue = textValue(scrapedValue ?? "").trim();

      if (nextValue) {
        resolveScrapeFieldUpdate({ currentForm, fieldName, nextValue, result });
      }
    }

    return result;
  },
  urlHostname = function urlHostname(url: string): string {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  },
  resolveScrapeSource = function resolveScrapeSource(url: string): string {
    const company = inferGradingCompany(url);
    if (company !== undefined) {
      return company;
    }
    {
      const hostname = urlHostname(url);
      if (hostname.length > 0) {
        return hostname;
      }
      return "the page";
    }
  },
  isJsonPrimitive = function isJsonPrimitive(
    value: unknown,
  ): value is null | string | number | boolean {
    return (
      value === null ||
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    );
  },
  isJsonValue = function isJsonValue(
    value: unknown,
  ): value is DomainTypes.JsonValue {
    if (value === undefined) {
      return false;
    }
    if (isJsonPrimitive(value)) {
      return true;
    }
    if (Array.isArray(value)) {
      return value.every((entry) => isJsonValue(entry));
    }
    if (typeof value === "object") {
      return Object.values(value).every((entry) => isJsonValue(entry));
    }
    return false;
  },
  jsonDetailsFor = function jsonDetailsFor(
    value: Readonly<Record<string, unknown>>,
  ): DomainTypes.JsonValue | undefined {
    if (Object.keys(value).length === 0 || !isJsonValue(value)) {
      return undefined;
    }
    return value;
  },
  pendingScrapedImagesFromPreview = function pendingScrapedImagesFromPreview(
    images: readonly ApiTypes.ScrapePreviewImage[],
  ): Record<string, string | undefined> {
    const pendingImages: Record<string, string | undefined> = {};

    for (const image of images) {
      pendingImages[`image_${image.type}_${image.variant}`] = image.sourceUrl;
    }

    return pendingImages;
  },
  // One scrape preview in, everything the editor needs out: the fields it can
  // Fill, the conflicts that need a decision, the raw details it shows, the
  // Images it staged, and the source name its report uses.
  scrapePageFieldNames = function scrapePageFieldNames(
    mappedUpdates: Readonly<Record<string, unknown>>,
  ): string[] {
    return Object.keys(mappedUpdates).filter(
      (fieldName) => fieldName !== "grading_company",
    );
  },
  planScrapeResult = function planScrapeResult({
    currentForm,
    result,
    url,
  }: ScrapePlanOptions): ScrapePlan {
    const mappedUpdates = mapScrapedFields(result.scraped_data, url),
      { autoFillUpdates, conflicts } = resolveScrapeUpdates(
        currentForm,
        mappedUpdates,
      );
    return {
      autoFillUpdates,
      conflicts,
      details: jsonDetailsFor(result.scraped_data),
      mappedUpdates,
      pageFieldNames: scrapePageFieldNames(mappedUpdates),
      pendingImages: pendingScrapedImagesFromPreview(result.images),
      source: resolveScrapeSource(url),
    };
  },
  scrapeCountLabel = function scrapeCountLabel(count: number): string {
    if (count === 1) {
      return "field";
    }
    return "fields";
  },
  formatScrapeSummary = function formatScrapeSummary({
    count,
    reason,
    source,
  }: {
    readonly count: number;
    readonly reason: ScrapeSummaryReason;
    readonly source: string;
  }): string {
    if (count) {
      return `Filled ${count} ${scrapeCountLabel(count)} from ${source}.`;
    }
    if (reason === "kept") {
      return "No fields changed; the current values were kept.";
    }
    return `No fields changed; the note already matches ${source}.`;
  },
  isCdpUnreachableError = function isCdpUnreachableError(
    error: unknown,
  ): boolean {
    const message = errorMessage(error);
    return /Unable to reach the configured CDP|CDP browser .* unavailable|json\/version|Received no response from the chromium|Browser tab vanished/i.test(
      message,
    );
  },
  noteScrapePlanModule = {
    formatScrapeSummary,
    isCdpUnreachableError,
    pendingScrapedImagesFromPreview,
    planScrapeResult,
    resolveScrapeUpdates,
    urlHostname,
  };

export default noteScrapePlanModule;
