"use no memo";

import type DomainTypes from "../../types/domain";
import type { JSX } from "react";
import noteFormModule from "../../lib/note-form";
import textValue from "../../lib/text";

interface ScrapedDetailsPanelProperties {
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

interface ScrapedDetailRowProperties {
  readonly detailKey: string;
  readonly value: DomainTypes.JsonValue;
}

interface ScrapedDetailRowsProperties {
  readonly entries: readonly (readonly [string, DomainTypes.JsonValue])[];
}

const { jsonObjectEntries } = noteFormModule,
  EMPTY_SCRAPED_DETAIL_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  resolveDetailContent = function resolveDetailContent(
    properties: ScrapedDetailRowProperties,
  ): JSX.Element | string {
    if (
      properties.detailKey === "source_url" &&
      typeof properties.value === "string"
    ) {
      return (
        <a href={properties.value} rel="noreferrer" target="_blank">
          {properties.value}
        </a>
      );
    }
    return textValue(properties.value);
  },
  ScrapedDetailRow = function ScrapedDetailRow(
    properties: ScrapedDetailRowProperties,
  ): JSX.Element {
    return (
      <div className="scraped-detail-row">
        <dt>{properties.detailKey.replaceAll("_", " ")}</dt>
        <dd>{resolveDetailContent(properties)}</dd>
      </div>
    );
  },
  ScrapedDetailRows = function ScrapedDetailRows(
    properties: ScrapedDetailRowsProperties,
  ): JSX.Element {
    return (
      <>
        {properties.entries.map(([key, value]) => {
          const returnValue = (
            <ScrapedDetailRow detailKey={key} key={key} value={value} />
          );
          return returnValue;
        })}
      </>
    );
  },
  resolveScrapedDetailEntries = function resolveScrapedDetailEntries(
    scrapeDetails: DomainTypes.JsonValue | undefined,
  ): readonly (readonly [string, DomainTypes.JsonValue])[] {
    return jsonObjectEntries(scrapeDetails).filter(
      ([, value]: readonly [string, DomainTypes.JsonValue]) =>
        value !== null && value !== "",
    );
  },
  ScrapedDetailsPanel = function ScrapedDetailsPanel(
    properties: ScrapedDetailsPanelProperties,
  ): JSX.Element | undefined {
    if (
      properties.scrapeDetails === null ||
      EMPTY_SCRAPED_DETAIL_VALUES.has(properties.scrapeDetails)
    ) {
      return undefined;
    }
    const entries = resolveScrapedDetailEntries(properties.scrapeDetails);
    return (
      <div className="scraped-details-panel scraped-details-panel--form">
        <h2 className="scraped-details-title">Scraped details</h2>
        <dl className="scraped-details-grid scraped-details-grid--form">
          <ScrapedDetailRows entries={entries} />
        </dl>
      </div>
    );
  };

export default ScrapedDetailsPanel;
