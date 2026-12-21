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

    scrapedDetailCuration.forEach(({ label, keys }) => {
      const key = keys.find((candidate) => values.has(candidate));

      if (!key) {
        return;
      }

      {
        const value = values.get(key);

        if (value === undefined) {
          return;
        }

        curated.push([label, value]);

        // Hide the spellings that repeat the chosen value, but keep a synonym
        // That carries something different for the disclosure.
        keys.forEach((candidate) => {
          if (
            values.has(candidate) &&
            textValue(values.get(candidate)) === textValue(value)
          ) {
            consumed.add(candidate);
          }
        });
      }
    });

    return {
      curated,
      more: entries.filter(([key]) => !consumed.has(key)),
    };
  },
  getSourceHost = function getSourceHost(
    value: DomainTypes.JsonValue | undefined,
  ): string {
    try {
      return new URL(textValue(value)).host || "View source page";
    } catch {
      return "View source page";
    }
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
        if (key === "images" || key === "details") {
          return false;
        }

        if (value == undefined) {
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
    return undefined;
  },
  commentDetailTitle = function commentDetailTitle(
    isComment: boolean,
    value: DomainTypes.JsonValue,
  ): string | undefined {
    if (isComment) {
      return textValue(value);
    }
    return undefined;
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
      return undefined;
    }
    return (
      <div className="scraped-details-grid scraped-details-grid--curated">
        {details.map(([label, value]) => (
          <ScrapedCuratedDetail key={label} label={label} value={value} />
        ))}
      </div>
    );
  },
  moreDetailClassName = function moreDetailClassName(
    isSource: boolean,
  ): string | undefined {
    if (isSource) {
      return "scraped-detail-source";
    }
    return undefined;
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
      return undefined;
    }
    return (
      <details className="scraped-details-more">
        <summary>Scraped details · {details.length}</summary>
        <div className="scraped-details-grid">
          {details.map(([key, value]) => (
            <ScrapedMoreDetail detailKey={key} key={key} value={value} />
          ))}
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
      return undefined;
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
