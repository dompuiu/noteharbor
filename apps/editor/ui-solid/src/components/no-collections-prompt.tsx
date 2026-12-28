import type { JSX } from "@solidjs/web";
import routesModule from "../lib/routes";

const { CATALOG_ROUTES, NEW_COLLECTION_ID } = routesModule,
  NoCollectionsRow = function NoCollectionsRow(properties: {
    readonly y: number;
  }): JSX.Element {
    return (
      <rect
        fill="var(--surface)"
        height="10"
        rx="3"
        stroke="currentColor"
        stroke-width="2"
        width="30"
        x="9"
        y={properties.y}
      />
    );
  },
  NoCollectionsLines = function NoCollectionsLines(): JSX.Element {
    return (
      <>
        <NoCollectionsRow y={8} />
        <NoCollectionsRow y={19} />
        <NoCollectionsRow y={30} />
        <path
          d="M14 13h9 M14 24h12 M14 35h7"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="2"
        />
      </>
    );
  },
  NoCollectionsArt = function NoCollectionsArt(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="showcase-empty-art"
        height="48"
        viewBox="0 0 48 48"
        width="48"
      >
        <NoCollectionsLines />
      </svg>
    );
  },
  NoCollectionsActions = function NoCollectionsActions(): JSX.Element {
    return (
      <div class="showcase-empty-actions">
        <a
          class="button button-primary"
          href={CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID)}
        >
          Create a collection
        </a>
        <a class="button" href={CATALOG_ROUTES.importExport}>
          Import / Export
        </a>
      </div>
    );
  },
  NoCollectionsPrompt = function NoCollectionsPrompt(): JSX.Element {
    return (
      <div class="showcase-empty-box no-collections-prompt">
        <NoCollectionsArt />
        <p class="showcase-empty-title">No collections yet.</p>
        <p class="showcase-empty-text muted">
          Collections organize your banknotes. Import an archive or create a
          collection to start adding notes.
        </p>
        <NoCollectionsActions />
      </div>
    );
  };

export default NoCollectionsPrompt;
