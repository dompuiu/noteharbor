import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type { JSX } from "@solidjs/web";
import type NotesTableView from "./notes-table-view";
import { Show } from "solid-js";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import allNotesScreenPartsModule from "./all-notes-screen-parts";
import type allNotesTableControllerModule from "./all-notes-table-controller";

type AllNotesRowsProperties = AllNotesScreenTypes["AllNotesRowsProperties"];
type AllNotesTableModel = ReturnType<
  typeof allNotesTableControllerModule.useAllNotesTableController
>;
type NotesTableViewProperties = Parameters<typeof NotesTableView>[0];
type PropertiesArguments = Readonly<{
  readonly model: AllNotesTableModel;
  readonly properties: AllNotesRowsProperties;
}>;
type ModelArgument = Readonly<{ readonly model: AllNotesTableModel }>;
type StaticPropertyKeys =
  | "ariaLabel"
  | "canInsert"
  | "canReorder"
  | "footerHint"
  | "hideableColumns"
  | "loading"
  | "onReorder"
  | "reorderRail"
  | "resetTitle"
  | "rowsPending"
  | "selectedIdSet"
  | "toggleAllVisible";
type ModelPropertyKeys =
  | "dragStateRef"
  | "filterBarHandleRef"
  | "focusAnchorRef"
  | "handlers"
  | "onCloseShortcuts"
  | "onFirstRow"
  | "selectAllRef"
  | "shellRef"
  | "table";
type DataPropertyKeys = "canMove" | "canResetView" | "columns";
type ConditionPropertyKeys = "conditions" | "emptyView";
type FooterVisibilityKeys =
  | "footerSummary"
  | "lastVisibleDataColumnKey"
  | "visibleColumnKeys";
type NotePropertyKeys = "notes" | "onConditionsChange" | "onResetView";
type ColumnDataKeys = "onToggleColumn" | "searchColumns";
type SortPropertyKeys = "showShortcutsHelp" | "showToolbar" | "sortDirection";
type TablePropertyKeys = "sortKey" | "tagNames" | "toggleSort";

const { hideableAllNotesColumns } = allNotesColumnsModule,
  { emptySelectedIds, noop } = allNotesScreenHelpers,
  { AllNotesEmptyContent, AllNotesRail } = allNotesScreenPartsModule,
  createStaticProperties = function createStaticProperties(): Pick<
    NotesTableViewProperties,
    StaticPropertyKeys
  > {
    return {
      ariaLabel: "All notes table",
      canInsert: false,
      canReorder: false,
      footerHint: undefined,
      hideableColumns: hideableAllNotesColumns,
      loading: false,
      onReorder: noop,
      reorderRail: false,
      resetTitle:
        "Clears the collection scope, filters and sort — keeps your columns",
      rowsPending: false,
      selectedIdSet: emptySelectedIds,
      toggleAllVisible: noop,
    };
  },
  createModelProperties = function createModelProperties(
    properties: ModelArgument,
  ): Pick<NotesTableViewProperties, ModelPropertyKeys> {
    const { model } = properties;
    return {
      dragStateRef: model.references.dragStateReference,
      filterBarHandleRef: model.references.filterBarReference,
      focusAnchorRef: model.references.focusAnchorReference,
      handlers: model.rowHandlers,
      onCloseShortcuts: (): void => {
        model.setShowShortcutsHelp(false);
      },
      onFirstRow: model.readTable().cursor.focusFirstRow,
      selectAllRef: model.references.selectAllReference,
      shellRef: model.references.shellReference,
      table: model.readTable(),
    };
  },
  createDataProperties = function createDataProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, DataPropertyKeys> {
    const { properties } = arguments_;
    return {
      get canMove(): boolean {
        return properties.collectionCount > 1;
      },
      get canResetView(): boolean {
        return properties.canResetView;
      },
      get columns(): NotesTableViewProperties["columns"] {
        return properties.columns;
      },
    };
  },
  createConditionProperties = function createConditionProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, ConditionPropertyKeys> {
    const { model, properties } = arguments_;
    return {
      get conditions(): NotesTableViewProperties["conditions"] {
        return properties.conditions;
      },
      get emptyView(): boolean {
        return model.isEmptyView();
      },
    };
  },
  createEmptyContentProperty = function createEmptyContentProperty(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, "emptyContent"> {
    const { properties } = arguments_;
    return {
      get emptyContent(): JSX.Element {
        return (
          <AllNotesEmptyContent
            collectionName={properties.collectionName}
            emptyLibrary={properties.totalCount === 0}
            onClearFilters={properties.onClearFilters}
          />
        );
      },
    };
  },
  createFooterStatusProperty = function createFooterStatusProperty(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, "footerStatus"> {
    const { model } = arguments_,
      footerStatus = (
        <Show when={model.readTable().find.status()}>
          <span class="table-footer-find">
            {model.readTable().find.status()}
          </span>
        </Show>
      );
    return { footerStatus };
  },
  createFooterVisibilityProperties = function createFooterVisibilityProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, FooterVisibilityKeys> {
    const { model, properties } = arguments_;
    return {
      get footerSummary(): JSX.Element {
        return model.summary();
      },
      get lastVisibleDataColumnKey(): string | undefined {
        return properties.lastVisibleDataColumnKey;
      },
      get visibleColumnKeys(): NotesTableViewProperties["visibleColumnKeys"] {
        return properties.visibleColumnKeys;
      },
    };
  },
  createNoteProperties = function createNoteProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, NotePropertyKeys> {
    const { properties } = arguments_;
    return {
      get notes(): NotesTableViewProperties["notes"] {
        return properties.notes;
      },
      get onConditionsChange(): NotesTableViewProperties["onConditionsChange"] {
        return properties.onConditionsChange;
      },
      get onResetView(): NotesTableViewProperties["onResetView"] {
        return properties.onResetView;
      },
    };
  },
  createColumnDataProperties = function createColumnDataProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, ColumnDataKeys> {
    const { properties } = arguments_;
    return {
      get onToggleColumn(): NotesTableViewProperties["onToggleColumn"] {
        return properties.onToggleColumn;
      },
      get searchColumns(): NotesTableViewProperties["searchColumns"] {
        return properties.searchColumns;
      },
    };
  },
  createRailStartProperty = function createRailStartProperty(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, "railStart"> {
    const { properties } = arguments_;
    return {
      get railStart(): JSX.Element {
        return (
          <AllNotesRail
            collectionCount={properties.collectionCount}
            collectionOptions={properties.collectionOptions}
            onAddNote={properties.onAddNote}
            onCollectionChange={properties.onCollectionChange}
            selectedCollectionId={properties.selectedCollectionId}
          />
        );
      },
    };
  },
  createSortProperties = function createSortProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, SortPropertyKeys> {
    const { model, properties } = arguments_;
    return {
      get showShortcutsHelp(): boolean {
        return model.showShortcutsHelp();
      },
      get showToolbar(): boolean {
        return properties.showToolbar;
      },
      get sortDirection(): NotesTableViewProperties["sortDirection"] {
        return properties.sortDirection;
      },
    };
  },
  createTableProperties = function createTableProperties(
    arguments_: PropertiesArguments,
  ): Pick<NotesTableViewProperties, TablePropertyKeys> {
    const { model, properties } = arguments_;
    return {
      get sortKey(): string {
        return model.effectiveSortKey();
      },
      get tagNames(): NotesTableViewProperties["tagNames"] {
        return properties.tagNames;
      },
      get toggleSort(): NotesTableViewProperties["toggleSort"] {
        return properties.onSort;
      },
    };
  },
  allNotesTablePropertiesModule = {
    createColumnDataProperties,
    createConditionProperties,
    createDataProperties,
    createEmptyContentProperty,
    createFooterStatusProperty,
    createFooterVisibilityProperties,
    createModelProperties,
    createNoteProperties,
    createRailStartProperty,
    createSortProperties,
    createStaticProperties,
    createTableProperties,
  };

export default allNotesTablePropertiesModule;
