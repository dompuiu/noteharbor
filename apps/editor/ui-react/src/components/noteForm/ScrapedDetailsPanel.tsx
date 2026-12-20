import { jsonObjectEntries } from "../../lib/noteForm";
import type { JsonValue } from "../../types/domain";
import { textValue } from "../../lib/text";

interface ScrapedDetailsPanelProps {
  scrapeDetails: JsonValue | null;
}

export const ScrapedDetailsPanel = function ScrapedDetailsPanel({
  scrapeDetails,
}: ScrapedDetailsPanelProps) {
  if (!scrapeDetails) {
    return null;
  }

  const scrapedDetailEntries = jsonObjectEntries(scrapeDetails);

  return (
    <div className="scraped-details-panel scraped-details-panel--form">
      <h2 className="scraped-details-title">Scraped details</h2>
      <dl className="scraped-details-grid scraped-details-grid--form">
        {scrapedDetailEntries
          .filter(([, value]) => value != null && value !== "")
          .map(([key, value]) => (
            <div className="scraped-detail-row" key={key}>
              <dt>{key.replaceAll("_", " ")}</dt>
              <dd>
                {key === "source_url" && typeof value === "string" ? (
                  <a href={value} rel="noreferrer" target="_blank">
                    {value}
                  </a>
                ) : (
                  textValue(value)
                )}
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
};
