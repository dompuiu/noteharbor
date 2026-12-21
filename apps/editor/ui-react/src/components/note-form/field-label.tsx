import type { ReactNode } from "react";

interface FieldLabelProperties {
  children?: ReactNode;
  htmlFor: string;
  label: string;
  scrapedFrom?: string;
  sourceId?: string;
}

const FieldLabel = function FieldLabel({
  children,
  htmlFor,
  label,
  scrapedFrom,
  sourceId,
}: FieldLabelProperties) {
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
