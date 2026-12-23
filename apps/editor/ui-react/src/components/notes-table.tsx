import { type JSX, useMemo } from "react";
import tableRouteModule, { type TableRoute } from "../lib/table-route";
import type NotesTableProperties from "./notes-table.types";
import NotesTableScreen from "./notes-table-screen";
import { useLocation } from "react-router-dom";
import useNotesTableController from "./notes-table-controller-hook";
import useNotesTableData from "./notes-table-data-hook";
import useNotesTableInteractions from "./notes-table-interactions-hook";
import useNotesTableRowState from "./notes-table-row-hook";
import useNotesTableUiState from "./notes-table-ui-hook";
import useTableFocusGlue from "../lib/use-table-focus-glue";
import useTableShortcuts from "../lib/use-table-shortcuts";

const { emptyTableRoute, parseTableHash } = tableRouteModule,
  NotesTable = function NotesTable(
    properties: NotesTableProperties,
  ): JSX.Element {
    const initialRoute = useMemo<TableRoute>(() => {
        if (typeof window === "undefined") {
          return emptyTableRoute();
        }
        return parseTableHash(globalThis.location.hash);
      }, []),
      location = useLocation(),
      currentRoute = parseTableHash(location.hash),
      data = useNotesTableData({
        ...properties,
        currentRoute,
        initialRoute,
        location,
      }),
      ui = useNotesTableUiState(properties, data),
      controller = useNotesTableController(properties, data, ui),
      interactions = useNotesTableInteractions({
        controller,
        data,
        props: properties,
        ui,
      }),
      rowState = useNotesTableRowState({
        controller,
        data,
        interactions,
        ui,
      });

    useTableFocusGlue({
      allVisibleSelected: ui.allVisibleSelected,
      clearRowCursor: interactions.clearRowCursor,
      collectionId: properties.collectionId,
      conditions: data.conditions,
      cursor: controller.cursor,
      deferredAnchorFocusRef: data.deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      editorCloseFocusRef: data.editorCloseFocusRef,
      editorOverlayOpen: interactions.editorOverlayOpen,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      focusRestoreNoteIdRef: data.focusRestoreNoteIdRef,
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      loading: data.loading,
      notesCollectionIdRef: data.notesCollectionIdRef,
      orderedNotes: ui.orderedNotes,
      pendingHighlightNoteIdsRef: data.pendingHighlightNoteIdsRef,
      pendingSlideshowLandingRef: interactions.pendingSlideshowLandingRef,
      resetColumnScroll: controller.resetColumnScroll,
      rowVirtualizer: controller.rowVirtualizer,
      rowsPending: ui.rowsPending,
      selectAllRef: ui.selectAllRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      slideshowRouteActive: interactions.slideshowRouteActive,
      someVisibleSelected: ui.someVisibleSelected,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScrollRef: controller.tableScrollRef,
    });

    useTableShortcuts({
      activeNoteId: controller.activeNoteId,
      announceReorderBlock: interactions.announceReorderBlock,
      bulkBarRef: data.bulkBarRef,
      canRenameCollection: Boolean(properties.onRenameCollection),
      canReorder: interactions.canReorder,
      cancelCollectionRename: ui.cancelCollectionRename,
      clearRowCursor: interactions.clearRowCursor,
      clearSelection: ui.clearSelection,
      collection: properties.collection,
      collectionId: properties.collectionId,
      confirmOpenRef: ui.confirmOpenRef,
      editorOverlayOpen: interactions.editorOverlayOpen,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      findHandleShortcut: controller.find.handleShortcut,
      focusFilterBar: () => data.filterBarRef.current?.focus(),
      focusRowByNoteId: controller.focusRowByNoteId,
      focusTableAnchor: ui.focusTableAnchor,
      focusedRowIdRef: controller.focusedRowIdRef,
      handleCopyNoteDetails: (note) =>
        void interactions.handleCopyNoteDetails(note),
      handleDeleteNote: interactions.handleDeleteNote,
      handleKeyboardReorder: interactions.handleKeyboardReorder,
      hasActiveFilters: data.hasActiveFilters,
      isCollectionEditing: Boolean(properties.isCollectionEditing),
      isNewCollection: Boolean(properties.isNewCollection),
      moveRowFocus: interactions.moveRowFocus,
      noCollections: ui.noCollections,
      onCancelCollectionEdit: properties.onCancelCollectionEdit,
      openCreateNote: interactions.openCreateNote,
      openCreateNoteAfter: interactions.openCreateNoteAfter,
      openEditor: interactions.openEditor,
      openSlideshow: interactions.openSlideshow,
      orderedNotes: ui.orderedNotes,
      pageTable: interactions.pageTable,
      panColumnsBy: controller.panColumnsBy,
      panColumnsToEdge: controller.panColumnsToEdge,
      renamingCollection: ui.renamingCollection,
      reorderHint: ui.reorderHint,
      reorderRail: ui.reorderRail,
      reorderSaveInFlightRef: interactions.reorderSaveInFlightRef,
      rowActionsMenuMapRef: rowState.rowActionsMenuMapRef,
      rowElementMapRef: controller.rowElementMapRef,
      savingCollectionRename: ui.savingCollectionRename,
      selectAllRef: ui.selectAllRef,
      selectedIdsRef: ui.selectedIdsRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      setConditions: data.setConditions,
      setShowShortcutsHelp: ui.setShowShortcutsHelp,
      showShortcutsHelp: ui.showShortcutsHelp,
      slideshowRouteActive: interactions.slideshowRouteActive,
      startCollectionRename: ui.startCollectionRename,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScreenRef: data.tableScreenRef,
      tableShellRef: data.tableShellRef,
    });

    return (
      <NotesTableScreen
        {...properties}
        controller={controller}
        data={data}
        interactions={interactions}
        rowState={rowState}
        ui={ui}
      />
    );
  };

export default NotesTable;
