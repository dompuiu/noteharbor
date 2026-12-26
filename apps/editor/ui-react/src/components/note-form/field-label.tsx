"use no memo";

import type { JSX } from "react";

interface FieldLabelProperties {
  readonly children?: LockedReactNode;
  readonly htmlFor: string;
  readonly label: string;
  readonly scrapedFrom?: string;
  readonly sourceId?: string;
}

interface FieldSourceBadgeProperties {
  readonly scrapedFrom: string;
  readonly sourceId: string | undefined;
}

const FieldSourceBadge = function FieldSourceBadge(
    properties: FieldSourceBadgeProperties,
  ): JSX.Element {
    return (
      <span
        className="field-source-badge"
        id={properties.sourceId}
        title={`Scraped from ${properties.scrapedFrom}`}
      >
        <span aria-hidden="true">Scraped</span>
        <span className="field-source-detail">
          Scraped from {properties.scrapedFrom}
        </span>
      </span>
    );
  },
  FieldLabel = function FieldLabel(
    properties: FieldLabelProperties,
  ): JSX.Element {
    return (
      <div className="field-label-row">
        <label htmlFor={properties.htmlFor}>{properties.label}</label>
        {Boolean(properties.scrapedFrom) && (
          <FieldSourceBadge
            scrapedFrom={properties.scrapedFrom ?? ""}
            sourceId={properties.sourceId}
          />
        )}
        {properties.children}
      </div>
    );
  };

export default FieldLabel;
