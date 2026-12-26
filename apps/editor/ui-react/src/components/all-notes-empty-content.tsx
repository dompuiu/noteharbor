"use no memo";

import type { JSX } from "react";
import { Link } from "react-router-dom";
import routesModule from "../lib/routes";

interface AllNotesEmptyContentProperties {
  readonly collectionName: string | undefined;
  readonly emptyLibrary: boolean;
  readonly onClearFilters: () => void;
}

// The All notes empty view: a library with no notes reads differently from a
// Filter that hid them, so each names its own recovery.
const { CATALOG_ROUTES } = routesModule,
  EmptyLibraryContent = function EmptyLibraryContent(): JSX.Element {
    return (
      <div className="table-empty-state">
        <p className="table-empty-title">No notes yet</p>
        <p className="table-empty-hint">
          Notes live inside collections. Import a collection or add a note to
          get started.
        </p>
        <div className="table-empty-actions">
          <Link className="button" to={CATALOG_ROUTES.collections}>
            Go to collections
          </Link>
          <Link className="button" to={CATALOG_ROUTES.importExport}>
            Import / Export
          </Link>
        </div>
      </div>
    );
  },
  filterEmptyMessage = function filterEmptyMessage(
    collectionName: string | undefined,
  ): string {
    if (collectionName !== undefined && collectionName.length > 0) {
      return `No notes in ${collectionName} match every filter in this view.`;
    }
    return "No note matches every filter in this view.";
  },
  AllNotesEmptyContent = function AllNotesEmptyContent({
    collectionName,
    emptyLibrary,
    onClearFilters,
  }: AllNotesEmptyContentProperties): JSX.Element {
    if (emptyLibrary) {
      return <EmptyLibraryContent />;
    }
    return (
      <div className="table-empty-state">
        <p className="table-empty-title">No notes match these filters.</p>
        <p className="table-empty-hint">{filterEmptyMessage(collectionName)}</p>
        <button className="button" onClick={onClearFilters} type="button">
          Clear filters
        </button>
      </div>
    );
  };

export default AllNotesEmptyContent;
