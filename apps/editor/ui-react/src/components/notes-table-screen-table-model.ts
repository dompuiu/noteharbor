import type { ComponentProps } from "react";
import type NotesTableBody from "./notes-table-body";
import type NotesTableScreenProperties from "./notes-table-screen.types";
import notesTableResolversModule from "./notes-table-resolvers";
import tableColumnsModule from "../lib/table-columns";
import type useTableDragScroll from "../lib/use-table-drag-scroll";

type BodyProperties = ComponentProps<typeof NotesTableBody>;

const { hideableColumns } = tableColumnsModule,
  {
    resolveFooterHint,
    resolveFooterStatus,
    resolveMoveRequest,
    resolveRailStart,
  } = notesTableResolversModule,
  tableModelFor = function tableModelFor(
    properties: Readonly<NotesTableScreenProperties>,
    autoScrollTableShell: ReturnType<typeof useTableDragScroll>,
  ): BodyProperties["table"] {
    const { controller, data, interactions, ui } = properties,
      isCollectionEditing = properties.isCollectionEditing ?? false,
      isNewCollection = properties.isNewCollection ?? false;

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
      footerHint: resolveFooterHint(ui.reorderHint),
      footerStatus: resolveFooterStatus({
        handleUndoReorder: interactions.handleUndoReorder,
        reorderLoading: interactions.reorderLoading,
        reorderUndo: interactions.reorderUndo,
        reorderUndoAvailable: interactions.reorderUndoAvailable,
      }),
      hideableColumns,
      lastVisibleDataColumnKey: ui.lastVisibleDataColumnKey,
      loading: data.loading,
      onCloseShortcuts: (): void => {
        ui.setShowShortcutsHelp(false);
      },
      onConditionsChange: data.handleConditionsChange,
      onDragOver: autoScrollTableShell,
      onReorder: interactions.handleReorder,
      onResetView: ui.resetTableState,
      onToggleColumn: data.toggleColumnVisibility,
      railStart: resolveRailStart({
        isCollectionEditing,
        isNewCollection,
        noCollections: ui.noCollections,
        openCreateNote: interactions.openCreateNote,
        showingNewCollectionForm: ui.showingNewCollectionForm,
      }),
      reorderAnnouncement: interactions.reorderAnnouncement,
      reorderRail: ui.reorderRail,
      rows: ui.deferredOrderedNotes,
      rowsCount: ui.orderedNotes.length,
      rowsPending: ui.rowsPending,
      searchColumns: ui.searchColumns,
      selectAllRef: ui.selectAllRef,
      selectedIdSet: ui.selectedIdSet,
      shellRef: data.tableShellRef,
      showShortcutsHelp: ui.showShortcutsHelp,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      table: controller.table,
      toggleAllVisible: ui.toggleAllVisible,
      toggleSort: data.toggleSort,
      visibleColumnKeys: data.visibleColumnKeys,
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
