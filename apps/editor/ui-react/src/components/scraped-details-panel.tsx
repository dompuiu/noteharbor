"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import scrapedDetailsModelModule from "./scraped-details-model";
import scrapedDetailsPartsModule from "./scraped-details-parts";

interface ScrapedDetailsPanelProperties {
  readonly note: DomainTypes.Note;
}

const {
    getScrapePanelTitle,
    getScrapedDetailEntries,
    getScrapedDetailSections,
  } = scrapedDetailsModelModule,
  { ScrapedCuratedDetails, ScrapedMoreDetails } = scrapedDetailsPartsModule,
  // The slide's scraped fields, curated first and the rest behind a disclosure.
  // A note with no scraped data renders nothing here.
  ScrapedDetailsPanel = function ScrapedDetailsPanel(
    properties: ScrapedDetailsPanelProperties,
  ): JSX.Element | undefined {
    const scrapedDetailEntries = getScrapedDetailEntries(properties.note),
      { curated: curatedScrapedDetails, more: moreScrapedDetails } =
        getScrapedDetailSections(scrapedDetailEntries);

    if (scrapedDetailEntries.length === 0) {
      return undefined;
    }

    return (
      <div className="scraped-details-panel">
        <p className="eyebrow">{getScrapePanelTitle(properties.note)}</p>
        <ScrapedCuratedDetails details={curatedScrapedDetails} />
        <ScrapedMoreDetails details={moreScrapedDetails} />
      </div>
    );
  };

export default ScrapedDetailsPanel;
