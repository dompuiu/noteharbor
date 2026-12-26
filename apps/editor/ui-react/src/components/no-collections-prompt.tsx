"use no memo";

import type { JSX } from "react";
import { Link } from "react-router-dom";
import routesModule from "../lib/routes";

// An empty library, not an outage: there is nothing to show yet, and a note
// Can't exist without a collection. So the two ways forward are the two ways
// Data can arrive. Uses the shared dashed empty-state box so the collections
// Home, the note editor, and the table's empty cell all read as one pattern.
interface NoCollectionsRowProperties {
  readonly y: number;
}

const { CATALOG_ROUTES, NEW_COLLECTION_ID } = routesModule,
  NoCollectionsRow = function NoCollectionsRow({
    y,
  }: NoCollectionsRowProperties): JSX.Element {
    return (
      <rect
        fill="var(--surface)"
        height="10"
        rx="3"
        stroke="currentColor"
        strokeWidth="2"
        width="30"
        x="9"
        y={y}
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
          strokeLinecap="round"
          strokeWidth="2"
        />
      </>
    );
  },
  NoCollectionsArt = function NoCollectionsArt(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="showcase-empty-art"
        focusable="false"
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
      <div className="showcase-empty-actions">
        <Link
          className="button button-primary"
          to={CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID)}
        >
          Create a collection
        </Link>
        <Link className="button" to={CATALOG_ROUTES.importExport}>
          Import / Export
        </Link>
      </div>
    );
  },
  NoCollectionsPrompt = function NoCollectionsPrompt(): JSX.Element {
    return (
      <div className="showcase-empty-box no-collections-prompt">
        <NoCollectionsArt />
        <p className="showcase-empty-title">No collections yet.</p>
        <p className="showcase-empty-text muted">
          Collections organize your banknotes. Import an archive or create a
          collection to start adding notes.
        </p>
        <NoCollectionsActions />
      </div>
    );
  };

export default NoCollectionsPrompt;
