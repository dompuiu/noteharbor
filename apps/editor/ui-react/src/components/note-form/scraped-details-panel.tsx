import type DomainTypes from "../../types/domain";
import type { JSX } from "react";
import noteFormModule from "../../lib/note-form";
import textValue from "../../lib/text";

interface ScrapedDetailsPanelProperties {
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

const { jsonObjectEntries } = noteFormModule,
  EMPTY_SCRAPED_DETAIL_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  ScrapedDetailRow = function ScrapedDetailRow({
    detailKey,
    value,
  }: {
    readonly detailKey: string;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    const content = (function resolveDetailContent(): JSX.Element | string {
      if (detailKey === "source_url" && typeof value === "string") {
        return (
          <a href={value} rel="noreferrer" target="_blank">
            {value}
          </a>
        );
      }
      return textValue(value);
    })();
    return (
      <div className="scraped-detail-row">
        <dt>{detailKey.replaceAll("_", " ")}</dt>
        <dd>{content}</dd>
      </div>
    );
  },
  ScrapedDetailsPanel = function ScrapedDetailsPanel({
    scrapeDetails,
  }: ScrapedDetailsPanelProperties): JSX.Element | undefined {
    if (
      scrapeDetails === null ||
      EMPTY_SCRAPED_DETAIL_VALUES.has(scrapeDetails)
    ) {
      return undefined;
    }

    const scrapedDetailEntries = jsonObjectEntries(scrapeDetails);

    return (
      <div className="scraped-details-panel scraped-details-panel--form">
        <h2 className="scraped-details-title">Scraped details</h2>
        <dl className="scraped-details-grid scraped-details-grid--form">
          {scrapedDetailEntries
            .filter(
              ([, value]: readonly [string, DomainTypes.JsonValue]) =>
                value !== null && value !== "",
            )
            .map(([key, value]: readonly [string, DomainTypes.JsonValue]) => {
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
