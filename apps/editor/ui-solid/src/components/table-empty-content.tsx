import type { JSX } from "@solidjs/web";
import NoCollectionsPrompt from "./no-collections-prompt";
import { Show } from "solid-js";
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

const { CATALOG_ROUTES } = routesModule,
  FilteredEmptyActions = function FilteredEmptyActions(properties: {
    readonly hasActiveFilters: boolean;
    readonly onClearFilters: () => void;
  }): JSX.Element {
    return (
      <div class="table-empty-actions">
        <Show when={properties.hasActiveFilters}>
          <button
            class="button"
            onClick={(): void => {
              properties.onClearFilters();
            }}
            type="button"
          >
            Clear filters
          </button>
        </Show>
      </div>
    );
  },
  FilteredEmptyState = function FilteredEmptyState(
    properties: TableEmptyContentProperties,
  ): JSX.Element {
    return (
      <div class="table-empty-state">
        <p class="table-empty-title">No notes match the active filters.</p>
        <FilteredEmptyActions
          hasActiveFilters={properties.hasActiveFilters}
          onClearFilters={properties.onClearFilters}
        />
        <p class="table-empty-hint">
          A chip filters one field. Same field values are ORed; different fields
          are ANDed.
        </p>
      </div>
    );
  },
  EmptyCollectionImportLink =
    function EmptyCollectionImportLink(): JSX.Element {
      return (
        <a class="button" href={CATALOG_ROUTES.importExport}>
          Import / Export
        </a>
      );
    },
  EmptyCollectionActions = function EmptyCollectionActions(
    properties: TableEmptyContentProperties,
  ): JSX.Element {
    return (
      <div class="table-empty-actions">
        <button
          class="button button-primary"
          onClick={(): void => {
            properties.onCreateNote();
          }}
          type="button"
        >
          Add the first note
        </button>
        <EmptyCollectionImportLink />
      </div>
    );
  },
  EmptyCollectionState = function EmptyCollectionState(
    properties: TableEmptyContentProperties,
  ): JSX.Element {
    return (
      <div class="table-empty-state">
        <p class="table-empty-title">No notes in this collection yet.</p>
        <Show
          when={!properties.isCollectionEditing && !properties.isNewCollection}
        >
          <EmptyCollectionActions {...properties} />
        </Show>
        <p class="table-empty-hint">
          A new note lands at the end of the collection’s order.
        </p>
      </div>
    );
  },
  TableEmptyContent = function TableEmptyContent(
    properties: TableEmptyContentProperties,
  ): JSX.Element {
    return (
      <Show when={!properties.noCollections} fallback={<NoCollectionsPrompt />}>
        <Show
          when={properties.notesCount > 0}
          fallback={<EmptyCollectionState {...properties} />}
        >
          <FilteredEmptyState {...properties} />
        </Show>
      </Show>
    );
  };

export default TableEmptyContent;
