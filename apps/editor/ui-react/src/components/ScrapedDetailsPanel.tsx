import type { JsonValue, Note } from "../types/domain";
import { textValue } from "../lib/text";

// The scraped labels that are worth a place on the slide itself. Each group
// Lists the spellings the three graders use so one value is shown once, never
// Repeated under two labels.
let scrapedDetailCuration = [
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
    note: Note | null | undefined,
  ): string {
    const company = String(note?.grading_company ?? "").trim();
    if (company) {
      return `${company} scrape`;
    }
    return "Scraped details";
  },
  getScrapedDetailSections = function getScrapedDetailSections(
    entries: [string, JsonValue][],
  ): {
    curated: [string, JsonValue][];
    more: [string, JsonValue][];
  } {
    const values = new Map(entries),
      curated: [string, JsonValue][] = [],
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
    value: JsonValue | null | undefined,
  ): string {
    try {
      return new URL(textValue(value)).host || "View source page";
    } catch {
      return "View source page";
    }
  },
  getScrapedDetailEntries = function getScrapedDetailEntries(
    note: Note | null | undefined,
  ): [string, JsonValue][] {
    const scrapedData = note?.scraped_data ?? null;

    if (!scrapedData || typeof scrapedData !== "object") {
      return [];
    }

    {
      const record = scrapedData as unknown as Record<string, JsonValue>,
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

        if (value === null) {
          return false;
        }

        return textValue(value).trim() !== "";
      });
    }
  };

// The slide's scraped fields, curated first and the rest behind a disclosure.
// A note with no scraped data renders nothing here.
export const ScrapedDetailsPanel = function ScrapedDetailsPanel({
  note,
}: {
  note: Note;
}) {
  const scrapedDetailEntries = getScrapedDetailEntries(note),
    { curated: curatedScrapedDetails, more: moreScrapedDetails } =
      getScrapedDetailSections(scrapedDetailEntries);

  if (scrapedDetailEntries.length === 0) {
    return null;
  }

  let content, content2;
  if (curatedScrapedDetails.length > 0) {
    content = (
      <div className="scraped-details-grid scraped-details-grid--curated">
        {curatedScrapedDetails.map(([label, value]) => {
          const isComment = label === "Comment";

          let resolvedClassName, resolvedTitle;
          if (isComment) {
            resolvedClassName = "scraped-detail-comment";
          } else {
            resolvedClassName = undefined;
          }

          if (isComment) {
            resolvedTitle = textValue(value);
          } else {
            resolvedTitle = undefined;
          }
          return (
            <p className={resolvedClassName} key={label} title={resolvedTitle}>
              <strong>{label}:</strong> {textValue(value)}
            </p>
          );
        })}
      </div>
    );
  } else {
    content = null;
  }

  if (moreScrapedDetails.length > 0) {
    content2 = (
      <details className="scraped-details-more">
        <summary>Scraped details · {moreScrapedDetails.length}</summary>
        <div className="scraped-details-grid">
          {moreScrapedDetails.map(([key, value]) => {
            const isSource = key === "source_url";

            let resolvedClassName, content, content2;
            if (isSource) {
              resolvedClassName = "scraped-detail-source";
            } else {
              resolvedClassName = undefined;
            }

            if (isSource) {
              content = "Source";
            } else {
              content = formatScrapedLabel(key);
            }

            if (isSource && isHttpUrl(value)) {
              content2 = (
                <a
                  href={textValue(value)}
                  rel="noreferrer"
                  target="_blank"
                  title={textValue(value)}
                >
                  {getSourceHost(value)}
                </a>
              );
            } else {
              content2 = textValue(value);
            }
            return (
              <p className={resolvedClassName} key={key}>
                <strong>{content}:</strong> {content2}
              </p>
            );
          })}
        </div>
      </details>
    );
  } else {
    content2 = null;
  }
  return (
    <div className="scraped-details-panel">
      <p className="eyebrow">{getScrapePanelTitle(note)}</p>
      {content}
      {content2}
    </div>
  );
};
