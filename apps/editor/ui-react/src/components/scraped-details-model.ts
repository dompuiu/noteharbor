import type DomainTypes from "../types/domain";
import textValue from "../lib/text";

interface ScrapedDetailSection {
  readonly keys: readonly string[];
  readonly label: string;
}

interface ScrapedDetailSections {
  readonly curated: readonly (readonly [string, DomainTypes.JsonValue])[];
  readonly more: readonly (readonly [string, DomainTypes.JsonValue])[];
}

// The scraped labels that are worth a place on the slide itself. Each group
// Lists the spellings the three graders use so one value is shown once, never
// Repeated under two labels.
const scrapedDetailCuration = [
    { keys: ["country", "region"], label: "Country" },
    {
      keys: ["catalog", "catalog_number", "catalog_no", "world_pick"],
      label: "Catalog",
    },
    {
      keys: ["date", "issue_date", "currency_date", "year", "years"],
      label: "Date",
    },
    { keys: ["grade", "display_grade", "grade_desc"], label: "Grade" },
    {
      keys: ["comment", "comments", "page_comments", "banknote_details"],
      label: "Comment",
    },
  ],
  formatScrapedLabel = function formatScrapedLabel(label: string): string {
    return textValue(label)
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  },
  isHttpUrl = function isHttpUrl(value: unknown): boolean {
    return /^https?:\/\//i.test(textValue(value ?? "").trim());
  },
  consumeRepeatedScrapedValues = function consumeRepeatedScrapedValues(
    keys: readonly string[],
    value: DomainTypes.JsonValue,
    context: {
      readonly consumed: Readonly<Set<string>>;
      readonly values: Readonly<Map<string, DomainTypes.JsonValue>>;
    },
  ): void {
    for (const candidate of keys) {
      if (
        context.values.has(candidate) &&
        textValue(context.values.get(candidate)) === textValue(value)
      ) {
        context.consumed.add(candidate);
      }
    }
  },
  curatedScrapedDetail = function curatedScrapedDetail(
    section: ScrapedDetailSection,
    values: Readonly<Map<string, DomainTypes.JsonValue>>,
    consumed: Readonly<Set<string>>,
  ): readonly [string, DomainTypes.JsonValue] | undefined {
    const key = section.keys.find((candidate) => values.has(candidate)),
      value = values.get(key ?? "");
    if (key === undefined || key === "" || value === undefined) {
      return undefined;
    }
    consumeRepeatedScrapedValues(section.keys, value, { consumed, values });
    return [section.label, value];
  },
  getScrapePanelTitle = function getScrapePanelTitle(
    note: DomainTypes.Note | undefined,
  ): string {
    const company = (note?.grading_company ?? "").trim();
    if (company) {
      return `${company} scrape`;
    }
    return "Scraped details";
  },
  collectCuratedScrapedDetails = function collectCuratedScrapedDetails(
    values: Readonly<Map<string, DomainTypes.JsonValue>>,
    consumed: Readonly<Set<string>>,
  ): readonly (readonly [string, DomainTypes.JsonValue])[] {
    const curated: (readonly [string, DomainTypes.JsonValue])[] = [];
    for (const section of scrapedDetailCuration) {
      const entry = curatedScrapedDetail(section, values, consumed);
      if (entry !== undefined) {
        curated.push(entry);
      }
    }
    return curated;
  },
  getScrapedDetailSections = function getScrapedDetailSections(
    entries: readonly (readonly [string, DomainTypes.JsonValue])[],
  ): ScrapedDetailSections {
    const values = new Map(entries),
      consumed = new Set<string>();
    return {
      curated: collectCuratedScrapedDetails(values, consumed),
      more: entries.filter(([key]) => !consumed.has(key)),
    };
  },
  getSourceHost = function getSourceHost(
    value: DomainTypes.JsonValue | undefined,
  ): string {
    let host = "";
    try {
      ({ host } = new URL(textValue(value)));
    } catch {
      return "View source page";
    }
    if (host) {
      return host;
    }
    return "View source page";
  },
  isJsonRecord = function isJsonRecord(
    value: DomainTypes.JsonValue | undefined,
  ): value is Readonly<Record<string, DomainTypes.JsonValue>> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      !Array.isArray(value)
    );
  },
  asScrapedRecord = function asScrapedRecord(
    value: DomainTypes.JsonValue | undefined,
  ): Readonly<Record<string, DomainTypes.JsonValue>> | undefined {
    if (!isJsonRecord(value)) {
      return undefined;
    }
    return value;
  },
  isScrapedDetailEntry = function isScrapedDetailEntry(
    key: string,
    value: DomainTypes.JsonValue,
  ): boolean {
    if (key === "images" || key === "details" || value === null) {
      return false;
    }
    return textValue(value).trim() !== "";
  },
  getScrapedDetailEntries = function getScrapedDetailEntries(
    note: DomainTypes.Note | undefined,
  ): readonly [string, DomainTypes.JsonValue][] {
    const record = asScrapedRecord(note?.scraped_data);
    if (record === undefined) {
      return [];
    }
    return Object.entries(asScrapedRecord(record.details) ?? record).filter(
      ([key, value]: readonly [string, DomainTypes.JsonValue]) =>
        isScrapedDetailEntry(key, value),
    );
  },
  scrapedDetailsModelModule = {
    formatScrapedLabel,
    getScrapePanelTitle,
    getScrapedDetailEntries,
    getScrapedDetailSections,
    getSourceHost,
    isHttpUrl,
  };

export default scrapedDetailsModelModule;
