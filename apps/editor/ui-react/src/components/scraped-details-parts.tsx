"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import scrapedDetailsModelModule from "./scraped-details-model";
import textValue from "../lib/text";

interface ScrapedMoreDetailValueProperties {
  readonly isSource: boolean;
  readonly value: DomainTypes.JsonValue;
}

interface ScrapedDetailsListProperties {
  readonly details: readonly (readonly [string, DomainTypes.JsonValue])[];
}

const { formatScrapedLabel, getSourceHost, isHttpUrl } =
    scrapedDetailsModelModule,
  commentDetailClassName = function commentDetailClassName(
    isComment: boolean,
  ): string | undefined {
    if (isComment) {
      return "scraped-detail-comment";
    }
    return undefined;
  },
  commentDetailTitle = function commentDetailTitle(
    isComment: boolean,
    value: DomainTypes.JsonValue,
  ): string | undefined {
    if (isComment) {
      return textValue(value);
    }
    return undefined;
  },
  ScrapedCuratedDetail = function ScrapedCuratedDetail({
    label,
    value,
  }: {
    readonly label: string;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    const isComment = label === "Comment";

    return (
      <p
        className={commentDetailClassName(isComment)}
        title={commentDetailTitle(isComment, value)}
      >
        <strong>{label}:</strong> {textValue(value)}
      </p>
    );
  },
  ScrapedCuratedDetails = function ScrapedCuratedDetails({
    details,
  }: {
    readonly details: readonly (readonly [string, DomainTypes.JsonValue])[];
  }): JSX.Element | undefined {
    if (details.length === 0) {
      return undefined;
    }
    return (
      <div className="scraped-details-grid scraped-details-grid--curated">
        {details.map(([label, value]) => {
          const returnValue = (
            <ScrapedCuratedDetail key={label} label={label} value={value} />
          );
          return returnValue;
        })}
      </div>
    );
  },
  moreDetailClassName = function moreDetailClassName(
    isSource: boolean,
  ): string | undefined {
    if (isSource) {
      return "scraped-detail-source";
    }
    return undefined;
  },
  moreDetailLabel = function moreDetailLabel(
    isSource: boolean,
    key: string,
  ): string {
    if (isSource) {
      return "Source";
    }
    return formatScrapedLabel(key);
  },
  ScrapedMoreDetailValue = function ScrapedMoreDetailValue(
    properties: ScrapedMoreDetailValueProperties,
  ): JSX.Element {
    const { isSource, value } = properties;
    if (isSource && isHttpUrl(value)) {
      return (
        <a
          href={textValue(value)}
          rel="noreferrer"
          target="_blank"
          title={textValue(value)}
        >
          {getSourceHost(value)}
        </a>
      );
    }
    return <>{textValue(value)}</>;
  },
  ScrapedMoreDetail = function ScrapedMoreDetail({
    detailKey,
    value,
  }: {
    readonly detailKey: string;
    readonly value: DomainTypes.JsonValue;
  }): JSX.Element {
    const isSource = detailKey === "source_url";

    return (
      <p className={moreDetailClassName(isSource)}>
        <strong>{moreDetailLabel(isSource, detailKey)}:</strong>{" "}
        <ScrapedMoreDetailValue isSource={isSource} value={value} />
      </p>
    );
  },
  ScrapedMoreDetails = function ScrapedMoreDetails(
    properties: ScrapedDetailsListProperties,
  ): JSX.Element | undefined {
    if (properties.details.length === 0) {
      return undefined;
    }
    return (
      <details className="scraped-details-more">
        <summary>Scraped details · {properties.details.length}</summary>
        <div className="scraped-details-grid">
          {properties.details.map(([key, value]) => {
            const returnValue = (
              <ScrapedMoreDetail detailKey={key} key={key} value={value} />
            );
            return returnValue;
          })}
        </div>
      </details>
    );
  },
  scrapedDetailsPartsModule = {
    ScrapedCuratedDetails,
    ScrapedMoreDetails,
  };

export default scrapedDetailsPartsModule;
