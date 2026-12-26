import type { ComponentProps, JSX } from "react";
import AddNoteButton from "./add-note-button";
import type AllNotesTableTypes from "./all-notes-table.types";
import NotesTableView from "./notes-table-view";
import SelectField from "./select-field";
import type useAllNotesTableController from "./all-notes-table-controller";

interface CollectionPickerProperties {
  readonly collectionOptions: AllNotesTableProperties["collectionOptions"];
  readonly onCollectionChange: (value: string) => void;
  readonly selectedCollectionId: number | undefined;
}

interface AllNotesRailProperties {
  readonly collectionCount: number;
  readonly collectionOptions: AllNotesTableProperties["collectionOptions"];
  readonly onAddNote: () => void;
  readonly onCollectionChange: (value: string) => void;
  readonly selectedCollectionId: number | undefined;
}

type AllNotesTableController = ReturnType<typeof useAllNotesTableController>;
type AllNotesTableProperties = AllNotesTableTypes["AllNotesTableProperties"];
type NotesTableViewComponentProperties = ComponentProps<typeof NotesTableView>;
type NotesTableViewDataProperties = Pick<
  NotesTableViewComponentProperties,
  | "ariaLabel"
  | "canResetView"
  | "columns"
  | "emptyContent"
  | "emptyView"
  | "filterBar"
  | "filterBarRef"
  | "focusAnchorRef"
  | "footerSummary"
  | "handlers"
  | "hideableColumns"
  | "lastVisibleDataColumnKey"
  | "rows"
>;
type NotesTableViewActionProperties = Pick<
  NotesTableViewComponentProperties,
  | "onCloseShortcuts"
  | "onResetView"
  | "onToggleColumn"
  | "resetTitle"
  | "showShortcutsHelp"
  | "showToolbar"
  | "surface"
  | "table"
  | "visibleColumnKeys"
>;
type NotesTableViewRailProperties = Pick<
  NotesTableViewComponentProperties,
  "railStart"
>;

const TypedNotesTableView = NotesTableView,
  TypedSelectField = SelectField,
  createCollectionChangeHandler = function createCollectionChangeHandler(
    onCollectionChange: (value: string) => void,
  ): (value: string | number) => void {
    return function handleCollectionChange(value: string | number): void {
      onCollectionChange(String(value));
    };
  },
  CollectionPicker = function CollectionPicker({
    collectionOptions,
    onCollectionChange,
    selectedCollectionId,
  }: CollectionPickerProperties): JSX.Element {
    return (
      <TypedSelectField
        ariaLabel="Collection"
        onChange={createCollectionChangeHandler(onCollectionChange)}
        options={collectionOptions}
        value={selectedCollectionId ?? ""}
        wrapperClassName="all-notes-collection-picker"
      />
    );
  },
  AllNotesRail = function AllNotesRail({
    collectionCount,
    collectionOptions,
    onAddNote,
    onCollectionChange,
    selectedCollectionId,
  }: AllNotesRailProperties): JSX.Element {
    return (
      <>
        <AddNoteButton disabled={collectionCount === 0} onClick={onAddNote} />
        <CollectionPicker
          collectionOptions={collectionOptions}
          onCollectionChange={onCollectionChange}
          selectedCollectionId={selectedCollectionId}
        />
      </>
    );
  },
  buildNotesTableViewFilterBar = function buildNotesTableViewFilterBar(
    controller: AllNotesTableController,
  ): NotesTableViewComponentProperties["filterBar"] {
    const { properties } = controller;
    return {
      conditions: properties.conditions,
      hasRows: properties.notes.length > 0,
      onConditionsChange: properties.onConditionsChange,
      searchColumns: properties.searchColumns,
      tagNames: properties.tagNames,
    };
  },
  buildNotesTableViewSurface = function buildNotesTableViewSurface(
    controller: AllNotesTableController,
  ): NotesTableViewComponentProperties["surface"] {
    const { properties, rows, state } = controller;
    return {
      allVisibleSelected: false,
      ariaBusy: properties.rowsPending ?? false,
      canMove: false,
      canReorder: false,
      dragStateRef: state.dragStateReference,
      loading: false,
      onReorder: (): void => undefined,
      reorderRail: false,
      selectedIdSet: rows.selectedIdSet,
      sortDirection: properties.sortDirection,
      sortKey: rows.effectiveSortKey,
      toggleAllVisible: (): void => undefined,
      toggleSort: properties.onSort,
    };
  },
  isEmptyNotesView = function isEmptyNotesView(
    properties: AllNotesTableProperties,
  ): boolean {
    return properties.notes.length === 0 && properties.rowsPending !== true;
  },
  buildNotesTableViewDataProperties =
    function buildNotesTableViewDataProperties(
      controller: AllNotesTableController,
    ): NotesTableViewDataProperties {
      const { properties, rows, state } = controller;
      return {
        ariaLabel: "All notes table",
        canResetView: properties.canResetView,
        columns: properties.columns,
        emptyContent: properties.emptyContent,
        emptyView: isEmptyNotesView(properties),
        filterBar: buildNotesTableViewFilterBar(controller),
        filterBarRef: state.filterBarReference,
        focusAnchorRef: state.tableFocusAnchorReference,
        footerSummary: rows.summary,
        handlers: rows.rowHandlers,
        hideableColumns: properties.hideableColumns,
        lastVisibleDataColumnKey: properties.lastVisibleDataColumnKey,
        rows: properties.notes,
      };
    },
  buildNotesTableViewActionProperties =
    function buildNotesTableViewActionProperties(
      controller: AllNotesTableController,
    ): NotesTableViewActionProperties {
      const { properties, state, table } = controller;
      return {
        onCloseShortcuts: (): void => {
          state.setShowShortcutsHelp(false);
        },
        onResetView: properties.onResetView,
        onToggleColumn: properties.onToggleColumn,
        resetTitle:
          "Clears the collection scope, filters and sort — keeps your columns",
        showShortcutsHelp: state.showShortcutsHelp,
        showToolbar: properties.showToolbar,
        surface: buildNotesTableViewSurface(controller),
        table,
        visibleColumnKeys: properties.visibleColumnKeys,
      };
    },
  buildNotesTableViewRailProperties =
    function buildNotesTableViewRailProperties(
      controller: AllNotesTableController,
    ): NotesTableViewRailProperties {
      const { properties } = controller;
      return {
        railStart: (
          <AllNotesRail
            collectionCount={properties.collectionCount}
            collectionOptions={properties.collectionOptions}
            onAddNote={properties.onAddNote}
            onCollectionChange={properties.onCollectionChange}
            selectedCollectionId={properties.selectedCollectionId}
          />
        ),
      };
    },
  AllNotesTableView = function AllNotesTableView({
    controller,
  }: {
    readonly controller: AllNotesTableController;
  }): JSX.Element {
    const tableProperties = {
      ...buildNotesTableViewDataProperties(controller),
      ...buildNotesTableViewActionProperties(controller),
      ...buildNotesTableViewRailProperties(controller),
    };
    return <TypedNotesTableView {...tableProperties} />;
  };

export default AllNotesTableView;
