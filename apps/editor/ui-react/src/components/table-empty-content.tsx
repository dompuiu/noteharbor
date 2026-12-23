import type { JSX } from "react";
import { Link } from "react-router-dom";
import NoCollectionsPrompt from "./no-collections-prompt";
import routesModule from "../lib/routes";

interface TableEmptyContentProperties {
  readonly hasActiveFilters: boolean;
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly noCollections: boolean;
  readonly notesCount: number;
  readonly onClearFilters: () => void;
  readonly onCreateNote: () => void;
}

// The one body row the screen still owns: the empty view. It says which kind
// Of empty this is, because a failed filter and a fresh collection need
// Different recoveries.
const { CATALOG_ROUTES } = routesModule,
  TableEmptyContent = function TableEmptyContent({
    hasActiveFilters,
    isCollectionEditing,
    isNewCollection,
    noCollections,
    notesCount,
    onClearFilters,
    onCreateNote,
  }: TableEmptyContentProperties): JSX.Element {
    if (noCollections) {
      return <NoCollectionsPrompt />;
    }

    if (notesCount) {
      // A filter that matches nothing is the most travelled error path in the
      // Screen: say the view is empty, not the collection, and put a recovery
      // Next to it.
      return (
        <div className="table-empty-state">
          <p className="table-empty-title">
            No notes match the active filters.
          </p>
          <div className="table-empty-actions">
            {hasActiveFilters && (
              <button className="button" onClick={onClearFilters} type="button">
                Clear filters
              </button>
            )}
          </div>
          <p className="table-empty-hint">
            A chip filters one field. Same field values are ORed; different
            fields are ANDed.
          </p>
        </div>
      );
    }

    // An empty collection is a first-run moment, not a failed query: it names
    // Itself, offers both ways a note can arrive, and says where the new note
    // Will land. The filtered-empty state above explains the filter model
    // Instead, so the two never read alike.
    return (
      <div className="table-empty-state">
        <p className="table-empty-title">No notes in this collection yet.</p>
        {!(isCollectionEditing || isNewCollection) && (
          <div className="table-empty-actions">
            <button
              className="button button-primary"
              onClick={onCreateNote}
              type="button"
            >
              Add the first note
            </button>
            <Link className="button" to={CATALOG_ROUTES.importExport}>
              Import / Export
            </Link>
          </div>
        )}
        <p className="table-empty-hint">
          A new note lands at the end of the collection’s order.
        </p>
      </div>
    );
  };

export default TableEmptyContent;
