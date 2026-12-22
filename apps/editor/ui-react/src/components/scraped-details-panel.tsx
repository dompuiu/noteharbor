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
    keys: string[],
    value: DomainTypes.JsonValue,
    context: {
      consumed: Set<string>;
      values: Map<string, DomainTypes.JsonValue>;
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
    { keys, label }: { keys: string[]; label: string },
    values: Map<string, DomainTypes.JsonValue>,
    consumed: Set<string>,
  ): [string, DomainTypes.JsonValue] | undefined {
    const key = keys.find((candidate) => values.has(candidate));

    if (!key) {
      return;
    }

    {
      const value = values.get(key);

      if (value === undefined) {
        return;
      }

      consumeRepeatedScrapedValues(keys, value, { consumed, values });
      return [label, value];
    }
  },
  getScrapePanelTitle = function getScrapePanelTitle(
    note: DomainTypes.Note | undefined,
  ): string {
    const company = String(note?.grading_company ?? "").trim();
    if (company) {
      return `${company} scrape`;
    }
    return "Scraped details";
  },
  getScrapedDetailSections = function getScrapedDetailSections(
    entries: [string, DomainTypes.JsonValue][],
  ): {
    curated: [string, DomainTypes.JsonValue][];
    more: [string, DomainTypes.JsonValue][];
  } {
    const values = new Map(entries),
      curated: [string, DomainTypes.JsonValue][] = [],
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
    let sourceUrl;
    try {
      sourceUrl = new URL(textValue(value));
    } catch {
      return "View source page";
    }
    return sourceUrl.host || "View source page";
  },
  getScrapedDetailEntries = function getScrapedDetailEntries(
    note: DomainTypes.Note | undefined,
  ): [string, DomainTypes.JsonValue][] {
    const scrapedData = note?.scraped_data ?? undefined;

    if (!scrapedData || typeof scrapedData !== "object") {
      return [];
    }

    {
      const record = scrapedData as unknown as Record<
          string,
          DomainTypes.JsonValue
        >,
        nested = record.details;
      let details;
      if (nested && typeof nested === "object") {
        details = nested;
      } else {
        details = record;
      }

      return Object.entries(details).filter(([key, value]) => {
        if (key === "images" || key === "details" || value == undefined) {
          return false;
        }

        return textValue(value).trim() !== "";
      });
    }
  },
  commentDetailClassName = function commentDetailClassName(
    isComment: boolean,
  ): string | undefined {
    if (isComment) {
      return "scraped-detail-comment";
    }
    return;
  },
  commentDetailTitle = function commentDetailTitle(
    isComment: boolean,
    value: DomainTypes.JsonValue,
  ): string | undefined {
    if (isComment) {
      return textValue(value);
    }
    return;
  },
  ScrapedCuratedDetail = function ScrapedCuratedDetail({
    label,
    value,
  }: {
    label: string;
    value: DomainTypes.JsonValue;
  }) {
    const isComment = label === "Comment";

    return (
      <p
        className={commentDetailClassName(isComment)}
        title={commentDetailTitle(isComment, value)}
      >
        <strong>{label}:</strong> {textValue(value)}
      </p>
    );
  },
  ScrapedCuratedDetails = function ScrapedCuratedDetails({
    details,
  }: {
    details: [string, DomainTypes.JsonValue][];
  }) {
    if (details.length === 0) {
      return;
    }
    return (
      <div className="scraped-details-grid scraped-details-grid--curated">
        {details.map(([label, value]) => {
          const returnValue = (
            <ScrapedCuratedDetail key={label} label={label} value={value} />
          );
          return returnValue;
        })}
      </div>
    );
  },
  moreDetailClassName = function moreDetailClassName(
    isSource: boolean,
  ): string | undefined {
    if (isSource) {
      return "scraped-detail-source";
    }
    return;
  },
  moreDetailLabel = function moreDetailLabel(
    isSource: boolean,
    key: string,
  ): string {
    if (isSource) {
      return "Source";
    }
    return formatScrapedLabel(key);
  },
  ScrapedMoreDetailValue = function ScrapedMoreDetailValue({
    isSource,
    value,
  }: {
    isSource: boolean;
    value: DomainTypes.JsonValue;
  }) {
    if (isSource && isHttpUrl(value)) {
      return (
        <a
          href={textValue(value)}
          rel="noreferrer"
          target="_blank"
          title={textValue(value)}
        >
          {getSourceHost(value)}
        </a>
      );
    }
    return <>{textValue(value)}</>;
  },
  ScrapedMoreDetail = function ScrapedMoreDetail({
    detailKey,
    value,
  }: {
    detailKey: string;
    value: DomainTypes.JsonValue;
  }) {
    const isSource = detailKey === "source_url";

    return (
      <p className={moreDetailClassName(isSource)}>
        <strong>{moreDetailLabel(isSource, detailKey)}:</strong>{" "}
        <ScrapedMoreDetailValue isSource={isSource} value={value} />
      </p>
    );
  },
  ScrapedMoreDetails = function ScrapedMoreDetails({
    details,
  }: {
    details: [string, DomainTypes.JsonValue][];
  }) {
    if (details.length === 0) {
      return;
    }
    return (
      <details className="scraped-details-more">
        <summary>Scraped details · {details.length}</summary>
        <div className="scraped-details-grid">
          {details.map(([key, value]) => {
            const returnValue = (
              <ScrapedMoreDetail detailKey={key} key={key} value={value} />
            );
            return returnValue;
          })}
        </div>
      </details>
    );
  },
  // The slide's scraped fields, curated first and the rest behind a disclosure.
  // A note with no scraped data renders nothing here.
  ScrapedDetailsPanel = function ScrapedDetailsPanel({
    note,
  }: {
    note: DomainTypes.Note;
  }) {
    const scrapedDetailEntries = getScrapedDetailEntries(note),
      { curated: curatedScrapedDetails, more: moreScrapedDetails } =
        getScrapedDetailSections(scrapedDetailEntries);

    if (scrapedDetailEntries.length === 0) {
      return;
    }

    return (
      <div className="scraped-details-panel">
        <p className="eyebrow">{getScrapePanelTitle(note)}</p>
        <ScrapedCuratedDetails details={curatedScrapedDetails} />
        <ScrapedMoreDetails details={moreScrapedDetails} />
      </div>
    );
  };

export default ScrapedDetailsPanel;
