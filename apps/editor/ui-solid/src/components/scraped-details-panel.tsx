/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/no-ternary, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Slide scraped details render curated fields and a disclosure for the rest. */
import { For, Show } from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import scrapedDetailsModule from "../lib/scraped-details";
import textValue from "../lib/text";

interface ScrapedDetailsPanelProperties {
  readonly note: DomainTypes.Note;
}

const {
    formatScrapedLabel,
    getScrapePanelTitle,
    getScrapedDetailEntries,
    getScrapedDetailSections,
    getSourceHost,
    isHttpUrl,
  } = scrapedDetailsModule,
  ScrapedCuratedDetail = function ScrapedCuratedDetail(properties: {
    readonly label: string;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    const isComment = (): boolean => properties.label === "Comment";
    return (
      <p
        class={isComment() ? "scraped-detail-comment" : undefined}
        title={isComment() ? textValue(properties.value) : undefined}
      >
        <strong>{properties.label}:</strong> {textValue(properties.value)}
      </p>
    );
  },
  ScrapedCuratedDetails = function ScrapedCuratedDetails(properties: {
    readonly details: readonly (readonly [string, DomainTypes.JsonValue])[];
  }): JSX.Element {
    return (
      <Show when={properties.details.length > 0}>
        <div class="scraped-details-grid scraped-details-grid--curated">
          <For each={properties.details}>
            {([label, value]) => {
              return <ScrapedCuratedDetail label={label} value={value} />;
            }}
          </For>
        </div>
      </Show>
    );
  },
  ScrapedMoreDetailValue = function ScrapedMoreDetailValue(properties: {
    readonly isSource: boolean;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    return (
      <Show
        when={properties.isSource && isHttpUrl(properties.value)}
        fallback={<>{textValue(properties.value)}</>}
      >
        <a
          href={textValue(properties.value)}
          rel="noreferrer"
          target="_blank"
          title={textValue(properties.value)}
        >
          {getSourceHost(properties.value)}
        </a>
      </Show>
    );
  },
  ScrapedMoreDetail = function ScrapedMoreDetail(properties: {
    readonly detailKey: string;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    const isSource = (): boolean => properties.detailKey === "source_url";
    return (
      <p class={isSource() ? "scraped-detail-source" : undefined}>
        <strong>
          {isSource() ? "Source" : formatScrapedLabel(properties.detailKey)}:
        </strong>{" "}
        <ScrapedMoreDetailValue
          isSource={isSource()}
          value={properties.value}
        />
      </p>
    );
  },
  ScrapedMoreDetails = function ScrapedMoreDetails(properties: {
    readonly details: readonly (readonly [string, DomainTypes.JsonValue])[];
  }): JSX.Element {
    return (
      <Show when={properties.details.length > 0}>
        <details class="scraped-details-more">
          <summary>Scraped details · {properties.details.length}</summary>
          <div class="scraped-details-grid">
            <For each={properties.details}>
              {([key, value]) => {
                return <ScrapedMoreDetail detailKey={key} value={value} />;
              }}
            </For>
          </div>
        </details>
      </Show>
    );
  },
  ScrapedDetailsPanel = function ScrapedDetailsPanel(
    properties: ScrapedDetailsPanelProperties,
  ): JSX.Element {
    const entries = (): readonly (readonly [string, DomainTypes.JsonValue])[] =>
        getScrapedDetailEntries(properties.note),
      sections = () => getScrapedDetailSections(entries());
    return (
      <Show when={entries().length > 0}>
        <div class="scraped-details-panel">
          <p class="eyebrow">{getScrapePanelTitle(properties.note)}</p>
          <ScrapedCuratedDetails details={sections().curated} />
          <ScrapedMoreDetails details={sections().more} />
        </div>
      </Show>
    );
  };

export default ScrapedDetailsPanel;
