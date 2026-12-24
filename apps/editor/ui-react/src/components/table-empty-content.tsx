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

interface TableEmptyStateProperties {
  readonly properties: TableEmptyContentProperties;
}

// The one body row the screen still owns: the empty view. It says which kind
// Of empty this is, because a failed filter and a fresh collection need
// Different recoveries.
const { CATALOG_ROUTES } = routesModule,
  FilteredEmptyActions = function FilteredEmptyActions({
    properties,
  }: TableEmptyStateProperties): JSX.Element {
    return (
      <div className="table-empty-actions">
        {properties.hasActiveFilters && (
          <button
            className="button"
            onClick={properties.onClearFilters}
            type="button"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  },
  FilteredEmptyState = function FilteredEmptyState({
    properties,
  }: TableEmptyStateProperties): JSX.Element {
    return (
      <div className="table-empty-state">
        <p className="table-empty-title">No notes match the active filters.</p>
        <FilteredEmptyActions properties={properties} />
        <p className="table-empty-hint">
          A chip filters one field. Same field values are ORed; different fields
          are ANDed.
        </p>
      </div>
    );
  },
  EmptyCollectionActions = function EmptyCollectionActions({
    properties,
  }: TableEmptyStateProperties): JSX.Element {
    return (
      <div className="table-empty-actions">
        <button
          className="button button-primary"
          onClick={properties.onCreateNote}
          type="button"
        >
          Add the first note
        </button>
        <Link className="button" to={CATALOG_ROUTES.importExport}>
          Import / Export
        </Link>
      </div>
    );
  },
  EmptyCollectionState = function EmptyCollectionState({
    properties,
  }: TableEmptyStateProperties): JSX.Element {
    return (
      <div className="table-empty-state">
        <p className="table-empty-title">No notes in this collection yet.</p>
        {!(properties.isCollectionEditing || properties.isNewCollection) && (
          <EmptyCollectionActions properties={properties} />
        )}
        <p className="table-empty-hint">
          A new note lands at the end of the collection’s order.
        </p>
      </div>
    );
  },
  TableEmptyState = function TableEmptyState({
    properties,
  }: TableEmptyStateProperties): JSX.Element {
    if (properties.noCollections) {
      return <NoCollectionsPrompt />;
    }
    if (properties.notesCount) {
      return <FilteredEmptyState properties={properties} />;
    }
    return <EmptyCollectionState properties={properties} />;
  },
  TableEmptyContent = function TableEmptyContent(
    properties: TableEmptyContentProperties,
  ): JSX.Element {
    return <TableEmptyState properties={properties} />;
  };

export default TableEmptyContent;
