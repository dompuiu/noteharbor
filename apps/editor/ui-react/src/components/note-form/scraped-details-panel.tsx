import type DomainTypes from "../../types/domain";
import noteFormModule from "../../lib/note-form";
import textValue from "../../lib/text";

interface ScrapedDetailsPanelProperties {
  scrapeDetails: DomainTypes.JsonValue | undefined;
}

const { jsonObjectEntries } = noteFormModule,
  ScrapedDetailRow = function ScrapedDetailRow({
    detailKey,
    value,
  }: {
    detailKey: string;
    value: DomainTypes.JsonValue;
  }) {
    let content;
    if (detailKey === "source_url" && typeof value === "string") {
      content = (
        <a href={value} rel="noreferrer" target="_blank">
          {value}
        </a>
      );
    } else {
      content = textValue(value);
    }
    return (
      <div className="scraped-detail-row">
        <dt>{detailKey.replaceAll("_", " ")}</dt>
        <dd>{content}</dd>
      </div>
    );
  },
  ScrapedDetailsPanel = function ScrapedDetailsPanel({
    scrapeDetails,
  }: ScrapedDetailsPanelProperties) {
    if (!scrapeDetails) {
      return;
    }

    const scrapedDetailEntries = jsonObjectEntries(scrapeDetails);

    return (
      <div className="scraped-details-panel scraped-details-panel--form">
        <h2 className="scraped-details-title">Scraped details</h2>
        <dl className="scraped-details-grid scraped-details-grid--form">
          {scrapedDetailEntries
            .filter(([, value]) => value != undefined && value !== "")
            .map(([key, value]) => {
              const returnValue = (
                <ScrapedDetailRow detailKey={key} key={key} value={value} />
              );
              return returnValue;
            })}
        </dl>
      </div>
    );
  };

export default ScrapedDetailsPanel;
