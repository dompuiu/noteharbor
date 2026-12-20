import type { JsonValue } from "../../types/domain";
import noteFormModule from "../../lib/noteForm";
import textValue from "../../lib/text";

let { jsonObjectEntries } = noteFormModule;

interface ScrapedDetailsPanelProps {
  scrapeDetails: JsonValue | undefined;
}

const ScrapedDetailsPanel = function ScrapedDetailsPanel({
  scrapeDetails,
}: ScrapedDetailsPanelProps) {
  if (!scrapeDetails) {
    return undefined;
  }

  const scrapedDetailEntries = jsonObjectEntries(scrapeDetails);

  return (
    <div className="scraped-details-panel scraped-details-panel--form">
      <h2 className="scraped-details-title">Scraped details</h2>
      <dl className="scraped-details-grid scraped-details-grid--form">
        {scrapedDetailEntries
          .filter(([, value]) => value != undefined && value !== "")
          .map(([key, value]) => {
            let content;
            if (key === "source_url" && typeof value === "string") {
              content = (
                <a href={value} rel="noreferrer" target="_blank">
                  {value}
                </a>
              );
            } else {
              content = textValue(value);
            }
            return (
              <div className="scraped-detail-row" key={key}>
                <dt>{key.replaceAll("_", " ")}</dt>
                <dd>{content}</dd>
              </div>
            );
          })}
      </dl>
    </div>
  );
};

export default ScrapedDetailsPanel;
