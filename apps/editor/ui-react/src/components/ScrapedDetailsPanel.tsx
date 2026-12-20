import type { JsonValue, Note } from "../types/domain";
import { textValue } from "../lib/text";

// The scraped labels that are worth a place on the slide itself. Each group
// Lists the spellings the three graders use so one value is shown once, never
// Repeated under two labels.
let scrapedDetailCuration = [
    { label: "Country", keys: ["country", "region"] },
    {
      label: "Catalog",
      keys: ["catalog", "catalog_number", "catalog_no", "world_pick"],
    },
    {
      label: "Date",
      keys: ["date", "issue_date", "currency_date", "year", "years"],
    },
    { label: "Grade", keys: ["grade", "display_grade", "grade_desc"] },
    {
      label: "Comment",
      keys: ["comment", "comments", "page_comments", "banknote_details"],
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
    return company ? `${company} scrape` : "Scraped details";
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
        nested = record.details,
        details = nested && typeof nested === "object" ? nested : record;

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

  return (
    <div className="scraped-details-panel">
      <p className="eyebrow">{getScrapePanelTitle(note)}</p>
      {curatedScrapedDetails.length > 0 ? (
        <div className="scraped-details-grid scraped-details-grid--curated">
          {curatedScrapedDetails.map(([label, value]) => {
            const isComment = label === "Comment";

            return (
              <p
                className={isComment ? "scraped-detail-comment" : undefined}
                key={label}
                title={isComment ? textValue(value) : undefined}
              >
                <strong>{label}:</strong> {textValue(value)}
              </p>
            );
          })}
        </div>
      ) : null}
      {moreScrapedDetails.length > 0 ? (
        <details className="scraped-details-more">
          <summary>Scraped details · {moreScrapedDetails.length}</summary>
          <div className="scraped-details-grid">
            {moreScrapedDetails.map(([key, value]) => {
              const isSource = key === "source_url";

              return (
                <p
                  className={isSource ? "scraped-detail-source" : undefined}
                  key={key}
                >
                  <strong>
                    {isSource ? "Source" : formatScrapedLabel(key)}:
                  </strong>{" "}
                  {isSource && isHttpUrl(value) ? (
                    <a
                      href={textValue(value)}
                      rel="noreferrer"
                      target="_blank"
                      title={textValue(value)}
                    >
                      {getSourceHost(value)}
                    </a>
                  ) : (
                    textValue(value)
                  )}
                </p>
              );
            })}
          </div>
        </details>
      ) : null}
    </div>
  );
};
