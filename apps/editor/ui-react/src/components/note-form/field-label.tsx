import type { JSX } from "react";

interface FieldLabelProperties {
  readonly children?: LockedReactNode;
  readonly htmlFor: string;
  readonly label: string;
  readonly scrapedFrom?: string;
  readonly sourceId?: string;
}

const FieldLabel = function FieldLabel({
  children,
  htmlFor,
  label,
  scrapedFrom,
  sourceId,
}: FieldLabelProperties): JSX.Element {
  return (
    <div className="field-label-row">
      <label htmlFor={htmlFor}>{label}</label>
      {Boolean(scrapedFrom) && (
        <span
          className="field-source-badge"
          id={sourceId}
          title={`Scraped from ${scrapedFrom}`}
        >
          <span aria-hidden="true">Scraped</span>
          <span className="field-source-detail">
            Scraped from {scrapedFrom}
          </span>
        </span>
      )}
      {children}
    </div>
  );
};

export default FieldLabel;
