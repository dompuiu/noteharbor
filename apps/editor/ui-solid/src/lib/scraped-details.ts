/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, import/no-named-export, typescript/prefer-readonly-parameter-types -- Scraped detail curation and lookup share one model. */
import type DomainTypes from "../types/domain";
import textValue from "./text";

interface ScrapedDetailSection {
  readonly keys: readonly string[];
  readonly label: string;
}

interface ScrapedDetailSections {
  readonly curated: readonly (readonly [string, DomainTypes.JsonValue])[];
  readonly more: readonly (readonly [string, DomainTypes.JsonValue])[];
}

const scrapedDetailCurationSolid: readonly ScrapedDetailSection[] = [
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
  formatScrapedLabelSolid = function formatScrapedLabelSolid(
    labelSolid: string,
  ): string {
    return textValue(labelSolid)
      .split("_")
      .filter(Boolean)
      .map(
        (partSolid) => partSolid.charAt(0).toUpperCase() + partSolid.slice(1),
      )
      .join(" ");
  },
  isHttpUrlSolid = function isHttpUrlSolid(value: unknown): boolean {
    return /^https?:\/\//i.test(textValue(value ?? "").trim());
  },
  consumeRepeatedScrapedValuesSolid =
    function consumeRepeatedScrapedValuesSolid(
      keysSolid: readonly string[],
      value: DomainTypes.JsonValue,
      contextSolid: {
        readonly consumed: Readonly<Set<string>>;
        readonly values: Readonly<Map<string, DomainTypes.JsonValue>>;
      },
    ): void {
      for (const candidateSolid of keysSolid) {
        if (
          contextSolid.values.has(candidateSolid) &&
          textValue(contextSolid.values.get(candidateSolid)) ===
            textValue(value)
        ) {
          contextSolid.consumed.add(candidateSolid);
        }
      }
    },
  curatedScrapedDetailSolid = function curatedScrapedDetailSolid(
    sectionSolid: ScrapedDetailSection,
    valuesSolid: Readonly<Map<string, DomainTypes.JsonValue>>,
    consumedSolid: Readonly<Set<string>>,
  ): readonly [string, DomainTypes.JsonValue] | undefined {
    const key = sectionSolid.keys.find((candidateSolid) =>
        valuesSolid.has(candidateSolid),
      ),
      value = valuesSolid.get(key ?? "");
    if (key === undefined || key === "" || value === undefined) {
      return undefined;
    }
    consumeRepeatedScrapedValuesSolid(sectionSolid.keys, value, {
      consumed: consumedSolid,
      values: valuesSolid,
    });
    return [sectionSolid.label, value];
  },
  getScrapePanelTitleSolid = function getScrapePanelTitleSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    const companySolid = (noteSolid?.grading_company ?? "").trim();
    if (companySolid) {
      return `${companySolid} scrape`;
    }
    return "Scraped details";
  },
  collectCuratedScrapedDetailsSolid =
    function collectCuratedScrapedDetailsSolid(
      valuesSolid: Readonly<Map<string, DomainTypes.JsonValue>>,
      consumedSolid: Readonly<Set<string>>,
    ): readonly (readonly [string, DomainTypes.JsonValue])[] {
      const curatedSolid: (readonly [string, DomainTypes.JsonValue])[] = [];
      for (const sectionSolid of scrapedDetailCurationSolid) {
        const entrySolid = curatedScrapedDetailSolid(
          sectionSolid,
          valuesSolid,
          consumedSolid,
        );
        if (entrySolid !== undefined) {
          curatedSolid.push(entrySolid);
        }
      }
      return curatedSolid;
    },
  getScrapedDetailSectionsSolid = function getScrapedDetailSectionsSolid(
    entriesSolid: readonly (readonly [string, DomainTypes.JsonValue])[],
  ): ScrapedDetailSections {
    const valuesSolid = new Map(entriesSolid),
      consumedSolid = new Set<string>();
    return {
      curated: collectCuratedScrapedDetailsSolid(valuesSolid, consumedSolid),
      more: entriesSolid.filter(([key]) => !consumedSolid.has(key)),
    };
  },
  getSourceHostSolid = function getSourceHostSolid(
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
  isJsonRecordSolid = function isJsonRecordSolid(
    value: DomainTypes.JsonValue | undefined,
  ): value is Readonly<Record<string, DomainTypes.JsonValue>> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      !Array.isArray(value)
    );
  },
  asScrapedRecordSolid = function asScrapedRecordSolid(
    value: DomainTypes.JsonValue | undefined,
  ): Readonly<Record<string, DomainTypes.JsonValue>> | undefined {
    if (!isJsonRecordSolid(value)) {
      return undefined;
    }
    return value;
  },
  isScrapedDetailEntrySolid = function isScrapedDetailEntrySolid(
    key: string,
    value: DomainTypes.JsonValue,
  ): boolean {
    if (key === "images" || key === "details" || value === null) {
      return false;
    }
    return textValue(value).trim() !== "";
  },
  getScrapedDetailEntriesSolid = function getScrapedDetailEntriesSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): readonly [string, DomainTypes.JsonValue][] {
    const recordSolid = asScrapedRecordSolid(noteSolid?.scraped_data);
    if (recordSolid === undefined) {
      return [];
    }
    return Object.entries(
      asScrapedRecordSolid(recordSolid.details) ?? recordSolid,
    ).filter(([key, value]: readonly [string, DomainTypes.JsonValue]) =>
      isScrapedDetailEntrySolid(key, value),
    );
  },
  scrapedDetailsModuleSolid = {
    formatScrapedLabel: formatScrapedLabelSolid,
    getScrapePanelTitle: getScrapePanelTitleSolid,
    getScrapedDetailEntries: getScrapedDetailEntriesSolid,
    getScrapedDetailSections: getScrapedDetailSectionsSolid,
    getSourceHost: getSourceHostSolid,
    isHttpUrl: isHttpUrlSolid,
  };

export default scrapedDetailsModuleSolid;
