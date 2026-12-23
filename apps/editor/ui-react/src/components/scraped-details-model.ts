import type DomainTypes from "../types/domain";
import textValue from "../lib/text";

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
    {
      keys,
      label,
    }: { readonly keys: readonly string[]; readonly label: string },
    values: Readonly<Map<string, DomainTypes.JsonValue>>,
    consumed: Readonly<Set<string>>,
  ): readonly [string, DomainTypes.JsonValue] | undefined {
    const key = keys.find((candidate) => values.has(candidate));

    if (key === undefined || key === "") {
      return undefined;
    }

    {
      const value = values.get(key);

      if (value === undefined) {
        return undefined;
      }

      consumeRepeatedScrapedValues(keys, value, { consumed, values });
      return [label, value];
    }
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
  getScrapedDetailSections = function getScrapedDetailSections(
    entries: readonly (readonly [string, DomainTypes.JsonValue])[],
  ): {
    curated: readonly (readonly [string, DomainTypes.JsonValue])[];
    more: readonly (readonly [string, DomainTypes.JsonValue])[];
  } {
    const values = new Map(entries),
      curated: (readonly [string, DomainTypes.JsonValue])[] = [],
      consumed = new Set<string>();

    for (const section of scrapedDetailCuration) {
      const entry = curatedScrapedDetail(section, values, consumed);

      if (entry) {
        curated.push(entry);
      }
    }

    return {
      curated,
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
  getScrapedDetailEntries = function getScrapedDetailEntries(
    note: DomainTypes.Note | undefined,
  ): readonly [string, DomainTypes.JsonValue][] {
    const scrapedData = note?.scraped_data,
      record = asScrapedRecord(scrapedData);

    if (record === undefined) {
      return [];
    }

    {
      const nested = asScrapedRecord(record.details),
        details = nested ?? record;

      return Object.entries(details).filter(
        ([key, value]: readonly [string, DomainTypes.JsonValue]) => {
          if (key === "images" || key === "details" || value === null) {
            return false;
          }

          return textValue(value).trim() !== "";
        },
      );
    }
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
