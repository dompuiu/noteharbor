import AddNoteButton from "./add-note-button";
import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type { JSX } from "@solidjs/web";
import SelectField from "./select-field";
import { Show } from "solid-js";
import TableCard from "./table-card";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import routesModule from "../lib/routes";
import tableLoadBodiesModule from "./table-load-bodies";

type CollectionOption = AllNotesScreenTypes["CollectionOption"];

interface AllNotesRailProperties {
  readonly collectionCount: number;
  readonly collectionOptions: readonly CollectionOption[];
  readonly onAddNote: () => void;
  readonly onCollectionChange: (value: string) => void;
  readonly selectedCollectionId: number | undefined;
}

const { CATALOG_ROUTES } = routesModule,
  { filterEmptyMessage } = allNotesScreenHelpers,
  { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  EmptyLibraryState = function EmptyLibraryState(): JSX.Element {
    return (
      <div class="table-empty-state">
        <p class="table-empty-title">No notes yet</p>
        <p class="table-empty-hint">
          Notes live inside collections. Import a collection or add a note to
          get started.
        </p>
        <div class="table-empty-actions">
          <a class="button" href={CATALOG_ROUTES.collections}>
            Go to collections
          </a>
          <a class="button" href={CATALOG_ROUTES.importExport}>
            Import / Export
          </a>
        </div>
      </div>
    );
  },
  ClearFiltersButton = function ClearFiltersButton(properties: {
    readonly onClearFilters: () => void;
  }): JSX.Element {
    return (
      <button
        class="button"
        onClick={(): void => {
          properties.onClearFilters();
        }}
        type="button"
      >
        Clear filters
      </button>
    );
  },
  FilteredEmptyState = function FilteredEmptyState(properties: {
    readonly collectionName: string | undefined;
    readonly onClearFilters: () => void;
  }): JSX.Element {
    return (
      <div class="table-empty-state">
        <p class="table-empty-title">No notes match these filters.</p>
        <p class="table-empty-hint">
          {filterEmptyMessage(properties.collectionName)}
        </p>
        <ClearFiltersButton onClearFilters={properties.onClearFilters} />
      </div>
    );
  },
  AllNotesEmptyContent = function AllNotesEmptyContent(properties: {
    readonly collectionName: string | undefined;
    readonly emptyLibrary: boolean;
    readonly onClearFilters: () => void;
  }): JSX.Element {
    return (
      <Show when={!properties.emptyLibrary} fallback={<EmptyLibraryState />}>
        <FilteredEmptyState
          collectionName={properties.collectionName}
          onClearFilters={properties.onClearFilters}
        />
      </Show>
    );
  },
  AllNotesLoadState = function AllNotesLoadState(properties: {
    readonly error: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <Show when={properties.error}>
        <TableCard cardClassName="table-load-error">
          <TableLoadErrorBody
            error={properties.error}
            errorTitle="Couldn’t load notes."
            onRetry={properties.onRetry}
          />
        </TableCard>
      </Show>
    );
  },
  AllNotesLoadingState = function AllNotesLoadingState(): JSX.Element {
    return (
      <TableCard cardClassName="table-loading">
        <TableLoadingBody detail="Reading every collection on this device." />
      </TableCard>
    );
  },
  AllNotesRailButton = function AllNotesRailButton(
    properties: AllNotesRailProperties,
  ): JSX.Element {
    return (
      <AddNoteButton
        disabled={properties.collectionCount === 0}
        onClick={properties.onAddNote}
        shortcut="a"
      />
    );
  },
  AllNotesCollectionPicker = function AllNotesCollectionPicker(
    properties: AllNotesRailProperties,
  ): JSX.Element {
    const handleChange = function handleChange(value: string | number): void {
      properties.onCollectionChange(String(value));
    };
    return (
      <SelectField
        ariaLabel="Collection"
        onChange={handleChange}
        options={properties.collectionOptions}
        value={properties.selectedCollectionId ?? ""}
        wrapperClassName="all-notes-collection-picker"
      />
    );
  },
  AllNotesRail = function AllNotesRail(
    properties: AllNotesRailProperties,
  ): JSX.Element {
    return (
      <>
        <AllNotesRailButton {...properties} />
        <AllNotesCollectionPicker {...properties} />
      </>
    );
  },
  allNotesScreenPartsModule = {
    AllNotesEmptyContent,
    AllNotesLoadState,
    AllNotesLoadingState,
    AllNotesRail,
  };

export default allNotesScreenPartsModule;
