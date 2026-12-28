import type { JSX } from "@solidjs/web";
import NoCollectionsPrompt from "./no-collections-prompt";

interface CatalogPromptHeadingProperties {
  readonly body: string;
  readonly heading: string;
}

const CatalogPromptHeading = function CatalogPromptHeading(
    properties: CatalogPromptHeadingProperties,
  ): JSX.Element {
    return (
      <div class="panel-heading">
        <div class="panel-heading-copy">
          <p class="eyebrow">Catalog</p>
          <h1>{properties.heading}</h1>
          <p class="muted">{properties.body}</p>
        </div>
      </div>
    );
  },
  EmptyCatalogPanel = function EmptyCatalogPanel(
    properties: CatalogPromptHeadingProperties,
  ): JSX.Element {
    return (
      <section class="screen-stack narrow-stack">
        <div class="panel">
          <CatalogPromptHeading
            body={properties.body}
            heading={properties.heading}
          />
          <NoCollectionsPrompt />
        </div>
      </section>
    );
  };

export default EmptyCatalogPanel;
