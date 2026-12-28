import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

interface FieldLabelProperties {
  readonly children?: ReadonlyContent;
  readonly htmlFor: string;
  readonly label: string;
  readonly scrapedFrom?: string;
  readonly sourceId?: string;
}

const FieldSourceBadge = function FieldSourceBadge(properties: {
    readonly scrapedFrom: string;
    readonly sourceId: string | undefined;
  }): JSX.Element {
    return (
      <span
        class="field-source-badge"
        id={properties.sourceId}
        title={`Scraped from ${properties.scrapedFrom}`}
      >
        <span aria-hidden="true">Scraped</span>
        <span class="field-source-detail">
          Scraped from {properties.scrapedFrom}
        </span>
      </span>
    );
  },
  FieldLabel = function FieldLabel(
    properties: FieldLabelProperties,
  ): JSX.Element {
    return (
      <div class="field-label-row">
        <label for={properties.htmlFor}>{properties.label}</label>
        <Show when={properties.scrapedFrom}>
          <FieldSourceBadge
            scrapedFrom={properties.scrapedFrom ?? ""}
            sourceId={properties.sourceId}
          />
        </Show>
        {properties.children}
      </div>
    );
  };

export default FieldLabel;
