"use no memo";

import type { JSX } from "react";
import NoCollectionsPrompt from "./no-collections-prompt";

interface CatalogPromptHeadingProperties {
  readonly body: string;
  readonly heading: string;
}

// The note editor can't open onto a collection that doesn't exist, so an empty
// Library explains the two ways to get data instead of showing a dead form.
const CatalogPromptHeading = function CatalogPromptHeading({
    body,
    heading,
  }: CatalogPromptHeadingProperties): JSX.Element {
    return (
      <div className="panel-heading">
        <div className="panel-heading-copy">
          <p className="eyebrow">Catalog</p>
          <h1>{heading}</h1>
          <p className="muted">{body}</p>
        </div>
      </div>
    );
  },
  EmptyCatalogPanel = function EmptyCatalogPanel({
    body,
    heading,
  }: CatalogPromptHeadingProperties): JSX.Element {
    return (
      <section className="screen-stack narrow-stack">
        <div className="panel">
          <CatalogPromptHeading body={body} heading={heading} />
          <NoCollectionsPrompt />
        </div>
      </section>
    );
  };

export default EmptyCatalogPanel;
