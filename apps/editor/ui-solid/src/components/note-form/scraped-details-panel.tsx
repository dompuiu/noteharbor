/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/no-ternary, eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../../types/domain";
import noteFormModule from "../../lib/note-form";
import noteScrapeModule from "../../lib/note-scrape";
import textValue from "../../lib/text";

interface ScrapedDetailsPanelProperties {
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

const { jsonObjectEntries } = noteFormModule,
  { EMPTY_SCRAPE_DETAIL_VALUES } = noteScrapeModule,
  ScrapedDetailRow = function ScrapedDetailRow(properties: {
    readonly detailKey: string;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    return (
      <div class="scraped-detail-row">
        <dt>{properties.detailKey.replaceAll("_", " ")}</dt>
        <dd>
          {properties.detailKey === "source_url" &&
          typeof properties.value === "string" ? (
            <a href={properties.value} rel="noreferrer" target="_blank">
              {properties.value}
            </a>
          ) : (
            textValue(properties.value)
          )}
        </dd>
      </div>
    );
  },
  ScrapedDetailsPanel = function ScrapedDetailsPanel(
    properties: ScrapedDetailsPanelProperties,
  ): JSX.Element {
    const entries = (): readonly (readonly [
      string,
      DomainTypes.JsonValue,
    ])[] => {
      return jsonObjectEntries(properties.scrapeDetails).filter(
        ([, value]) => value !== null && value !== "",
      );
    };
    return (
      <Show
        when={
          properties.scrapeDetails !== null &&
          !EMPTY_SCRAPE_DETAIL_VALUES.has(properties.scrapeDetails)
        }
      >
        <div class="scraped-details-panel scraped-details-panel--form">
          <h2 class="scraped-details-title">Scraped details</h2>
          <dl class="scraped-details-grid scraped-details-grid--form">
            <For each={entries()}>
              {([key, value]) => {
                return <ScrapedDetailRow detailKey={key} value={value} />;
              }}
            </For>
          </dl>
        </div>
      </Show>
    );
  };

export default ScrapedDetailsPanel;
