import type { ComponentProps } from "react";
import type NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableResolversModule from "./notes-table-resolvers";
import tableColumnsModule from "../lib/table-columns";
import type useTableDragScroll from "../lib/use-table-drag-scroll";

type BodyProperties = ComponentProps<typeof NotesTableBody>;
type TableProperties = BodyProperties["table"];

type TableStateProperties = Pick<
  TableProperties,
  | "allVisibleSelected"
  | "canMove"
  | "canReorder"
  | "columns"
  | "conditions"
  | "dragStateRef"
  | "filterBarRef"
  | "findStatus"
  | "focusAnchorRef"
  | "hideableColumns"
  | "lastVisibleDataColumnKey"
  | "loading"
>;
type TableFooterProperties = Pick<
  TableProperties,
  "footerHint" | "footerStatus" | "railStart"
>;
type TableRowsProperties = Pick<
  TableProperties,
  | "rows"
  | "rowsCount"
  | "rowsPending"
  | "searchColumns"
  | "selectAllRef"
  | "selectedIdSet"
>;
type TableActionProperties = Pick<
  TableProperties,
  | "onCloseShortcuts"
  | "onConditionsChange"
  | "onDragOver"
  | "onReorder"
  | "onResetView"
  | "onToggleColumn"
>;
type TableSummaryProperties = Pick<
  TableProperties,
  | "reorderAnnouncement"
  | "reorderRail"
  | "shellRef"
  | "showShortcutsHelp"
  | "sortDirection"
  | "sortKey"
  | "table"
  | "toggleAllVisible"
  | "toggleSort"
  | "visibleColumnKeys"
>;

const { hideableColumns } = tableColumnsModule,
  {
    resolveFooterHint,
    resolveFooterStatus,
    resolveMoveRequest,
    resolveRailStart,
  } = notesTableResolversModule,
  createCloseShortcutsHandler = function createCloseShortcutsHandler(
    properties: Readonly<NotesTableScreenProperties>,
  ): () => void {
    return function handleCloseShortcuts(): void {
      properties.ui.setShowShortcutsHelp(false);
    };
  },
  buildTableStateProperties = function buildTableStateProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): TableStateProperties {
    const { controller, data, interactions, ui } = properties;
    return {
      allVisibleSelected: ui.allVisibleSelected,
      canMove: ui.canMoveNotes,
      canReorder: interactions.canReorder,
      columns: ui.visibleColumns,
      conditions: data.conditions,
      dragStateRef: data.dragStateRef,
      filterBarRef: data.filterBarRef,
      findStatus: controller.find.status,
      focusAnchorRef: data.tableFocusAnchorRef,
      hideableColumns,
      lastVisibleDataColumnKey: ui.lastVisibleDataColumnKey,
      loading: data.loading,
    };
  },
  buildTableFooterStatus = function buildTableFooterStatus(
    properties: Readonly<NotesTableScreenProperties>,
  ): TableProperties["footerStatus"] {
    const { interactions } = properties;
    return resolveFooterStatus({
      handleUndoReorder: interactions.handleUndoReorder,
      reorderLoading: interactions.reorderLoading,
      reorderUndo: interactions.reorderUndo,
      reorderUndoAvailable: interactions.reorderUndoAvailable,
    });
  },
  buildTableFooterProperties = function buildTableFooterProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): TableFooterProperties {
    const { interactions, ui } = properties;
    return {
      footerHint: resolveFooterHint(ui.reorderHint),
      footerStatus: buildTableFooterStatus(properties),
      railStart: resolveRailStart({
        isCollectionEditing: properties.isCollectionEditing ?? false,
        isNewCollection: properties.isNewCollection ?? false,
        noCollections: ui.noCollections,
        openCreateNote: interactions.openCreateNote,
        showingNewCollectionForm: ui.showingNewCollectionForm,
      }),
    };
  },
  buildTableRowsProperties = function buildTableRowsProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): TableRowsProperties {
    const { ui } = properties;
    return {
      rows: ui.deferredOrderedNotes,
      rowsCount: ui.orderedNotes.length,
      rowsPending: ui.rowsPending,
      searchColumns: ui.searchColumns,
      selectAllRef: ui.selectAllRef,
      selectedIdSet: ui.selectedIdSet,
    };
  },
  buildTableActionProperties = function buildTableActionProperties(
    properties: Readonly<NotesTableScreenProperties>,
    autoScrollTableShell: ReturnType<typeof useTableDragScroll>,
  ): TableActionProperties {
    const { data, interactions, ui } = properties;
    return {
      onCloseShortcuts: createCloseShortcutsHandler(properties),
      onConditionsChange: data.handleConditionsChange,
      onDragOver: autoScrollTableShell,
      onReorder: interactions.handleReorder,
      onResetView: ui.resetTableState,
      onToggleColumn: data.toggleColumnVisibility,
    };
  },
  buildTableSummaryProperties = function buildTableSummaryProperties(
    properties: Readonly<NotesTableScreenProperties>,
  ): TableSummaryProperties {
    const { data, interactions, ui } = properties;
    return {
      reorderAnnouncement: interactions.reorderAnnouncement,
      reorderRail: ui.reorderRail,
      shellRef: data.tableShellRef,
      showShortcutsHelp: ui.showShortcutsHelp,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      table: properties.controller.table,
      toggleAllVisible: ui.toggleAllVisible,
      toggleSort: data.toggleSort,
      visibleColumnKeys: data.visibleColumnKeys,
    };
  },
  tableModelFor = function tableModelFor(
    properties: Readonly<NotesTableScreenProperties>,
    autoScrollTableShell: ReturnType<typeof useTableDragScroll>,
  ): TableProperties {
    return {
      ...buildTableActionProperties(properties, autoScrollTableShell),
      ...buildTableFooterProperties(properties),
      ...buildTableRowsProperties(properties),
      ...buildTableStateProperties(properties),
      ...buildTableSummaryProperties(properties),
    };
  },
  moveModelFor = function moveModelFor(
    properties: Readonly<NotesTableScreenProperties>,
  ): BodyProperties["move"] {
    return resolveMoveRequest({
      bumpCollectionNoteCount: properties.data.bumpCollectionNoteCount,
      collectionId: properties.collectionId,
      collections: properties.collections,
      handleMoveStayed: properties.interactions.handleMoveStayed,
      moveRequest: properties.interactions.moveRequest,
      notes: properties.data.notes,
      onNoteCountChange: properties.onNoteCountChange,
      setMoveRequest: properties.interactions.setMoveRequest,
    });
  },
  notesTableScreenTableModelModule = {
    moveModelFor,
    tableModelFor,
  };

export default notesTableScreenTableModelModule;
