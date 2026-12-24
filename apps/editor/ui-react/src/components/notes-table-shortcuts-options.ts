import type NotesTableProperties from "./notes-table.types";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableInteractions from "./notes-table-interactions-hook";
import type useNotesTableRowState from "./notes-table-row-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import type useTableShortcuts from "../lib/use-table-shortcuts";

interface ShortcutsModels {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly interactions: Readonly<ReturnType<typeof useNotesTableInteractions>>;
  readonly rowState: Readonly<ReturnType<typeof useNotesTableRowState>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

type ShortcutsOptions = Parameters<typeof useTableShortcuts>[0];

type ShortcutControllerProperties = Pick<
  ShortcutsOptions,
  | "activeNoteId"
  | "findHandleShortcut"
  | "focusRowByNoteId"
  | "focusedRowIdRef"
  | "panColumnsBy"
  | "panColumnsToEdge"
  | "rowElementMapRef"
>;
type ShortcutDataProperties = Pick<
  ShortcutsOptions,
  | "bulkBarRef"
  | "escapeResumeNoteIdRef"
  | "hasActiveFilters"
  | "setConditions"
  | "tableFocusAnchorRef"
  | "tableScreenRef"
  | "tableShellRef"
>;
type ShortcutInteractionProperties = Pick<
  ShortcutsOptions,
  | "announceReorderBlock"
  | "canReorder"
  | "clearRowCursor"
  | "editorOverlayOpen"
  | "handleDeleteNote"
  | "handleKeyboardReorder"
  | "moveRowFocus"
  | "openCreateNote"
  | "openCreateNoteAfter"
  | "openEditor"
  | "openSlideshow"
  | "pageTable"
  | "reorderSaveInFlightRef"
  | "slideshowRouteActive"
>;
type ShortcutPropertyProperties = Pick<
  ShortcutsOptions,
  | "canRenameCollection"
  | "collection"
  | "collectionId"
  | "isCollectionEditing"
  | "isNewCollection"
  | "onCancelCollectionEdit"
>;
type ShortcutUiStateProperties = Pick<
  ShortcutsOptions,
  | "cancelCollectionRename"
  | "clearSelection"
  | "confirmOpenRef"
  | "focusTableAnchor"
  | "noCollections"
  | "orderedNotes"
  | "renamingCollection"
  | "reorderHint"
>;
type ShortcutUiViewProperties = Pick<
  ShortcutsOptions,
  | "reorderRail"
  | "savingCollectionRename"
  | "selectAllRef"
  | "selectedIdsRef"
  | "selectionTabArmedRef"
  | "setShowShortcutsHelp"
  | "showShortcutsHelp"
  | "startCollectionRename"
>;
type ShortcutHelperProperties = Pick<
  ShortcutsOptions,
  "focusFilterBar" | "handleCopyNoteDetails"
>;
type ShortcutRowStateProperties = Pick<
  ShortcutsOptions,
  "rowActionsMenuMapRef"
>;

const createFocusFilterBarHandler = function createFocusFilterBarHandler(
    data: ShortcutsModels["data"],
  ): ShortcutsOptions["focusFilterBar"] {
    return function handleFocusFilterBar(): void {
      data.filterBarRef.current?.focus();
    };
  },
  createCopyNoteDetailsHandler = function createCopyNoteDetailsHandler(
    interactions: ShortcutsModels["interactions"],
  ): ShortcutsOptions["handleCopyNoteDetails"] {
    return function handleCopyNoteDetails(note): void {
      void interactions.handleCopyNoteDetails(note);
    };
  },
  buildShortcutControllerProperties =
    function buildShortcutControllerProperties(
      models: ShortcutsModels,
    ): ShortcutControllerProperties {
      const { controller } = models;
      return {
        activeNoteId: controller.activeNoteId,
        findHandleShortcut: controller.find.handleShortcut,
        focusRowByNoteId: controller.focusRowByNoteId,
        focusedRowIdRef: controller.focusedRowIdRef,
        panColumnsBy: controller.panColumnsBy,
        panColumnsToEdge: controller.panColumnsToEdge,
        rowElementMapRef: controller.rowElementMapRef,
      };
    },
  buildShortcutDataProperties = function buildShortcutDataProperties(
    models: ShortcutsModels,
  ): ShortcutDataProperties {
    const { data } = models;
    return {
      bulkBarRef: data.bulkBarRef,
      escapeResumeNoteIdRef: data.escapeResumeNoteIdRef,
      hasActiveFilters: data.hasActiveFilters,
      setConditions: data.setConditions,
      tableFocusAnchorRef: data.tableFocusAnchorRef,
      tableScreenRef: data.tableScreenRef,
      tableShellRef: data.tableShellRef,
    };
  },
  buildShortcutInteractionProperties =
    function buildShortcutInteractionProperties(
      interactions: ShortcutsModels["interactions"],
    ): ShortcutInteractionProperties {
      return {
        announceReorderBlock: interactions.announceReorderBlock,
        canReorder: interactions.canReorder,
        clearRowCursor: interactions.clearRowCursor,
        editorOverlayOpen: interactions.editorOverlayOpen,
        handleDeleteNote: interactions.handleDeleteNote,
        handleKeyboardReorder: interactions.handleKeyboardReorder,
        moveRowFocus: interactions.moveRowFocus,
        openCreateNote: interactions.openCreateNote,
        openCreateNoteAfter: interactions.openCreateNoteAfter,
        openEditor: interactions.openEditor,
        openSlideshow: interactions.openSlideshow,
        pageTable: interactions.pageTable,
        reorderSaveInFlightRef: interactions.reorderSaveInFlightRef,
        slideshowRouteActive: interactions.slideshowRouteActive,
      };
    },
  buildShortcutPropertyProperties = function buildShortcutPropertyProperties(
    properties: Readonly<NotesTableProperties>,
  ): ShortcutPropertyProperties {
    return {
      canRenameCollection: Boolean(properties.onRenameCollection),
      collection: properties.collection,
      collectionId: properties.collectionId,
      isCollectionEditing: Boolean(properties.isCollectionEditing),
      isNewCollection: Boolean(properties.isNewCollection),
      onCancelCollectionEdit: properties.onCancelCollectionEdit,
    };
  },
  buildShortcutUiStateProperties = function buildShortcutUiStateProperties(
    models: ShortcutsModels,
  ): ShortcutUiStateProperties {
    const { ui } = models;
    return {
      cancelCollectionRename: ui.cancelCollectionRename,
      clearSelection: ui.clearSelection,
      confirmOpenRef: ui.confirmOpenRef,
      focusTableAnchor: ui.focusTableAnchor,
      noCollections: ui.noCollections,
      orderedNotes: ui.orderedNotes,
      renamingCollection: ui.renamingCollection,
      reorderHint: ui.reorderHint,
    };
  },
  buildShortcutUiViewProperties = function buildShortcutUiViewProperties(
    models: ShortcutsModels,
  ): ShortcutUiViewProperties {
    const { ui } = models;
    return {
      reorderRail: ui.reorderRail,
      savingCollectionRename: ui.savingCollectionRename,
      selectAllRef: ui.selectAllRef,
      selectedIdsRef: ui.selectedIdsRef,
      selectionTabArmedRef: ui.selectionTabArmedRef,
      setShowShortcutsHelp: ui.setShowShortcutsHelp,
      showShortcutsHelp: ui.showShortcutsHelp,
      startCollectionRename: ui.startCollectionRename,
    };
  },
  buildShortcutHelperProperties = function buildShortcutHelperProperties(
    models: ShortcutsModels,
  ): ShortcutHelperProperties {
    return {
      focusFilterBar: createFocusFilterBarHandler(models.data),
      handleCopyNoteDetails: createCopyNoteDetailsHandler(models.interactions),
    };
  },
  buildShortcutRowStateProperties = function buildShortcutRowStateProperties(
    models: ShortcutsModels,
  ): ShortcutRowStateProperties {
    return {
      rowActionsMenuMapRef: models.rowState.rowActionsMenuMapRef,
    };
  },
  buildShortcutsOptions = function buildShortcutsOptions(
    properties: Readonly<NotesTableProperties>,
    models: ShortcutsModels,
  ): ShortcutsOptions {
    return {
      ...buildShortcutControllerProperties(models),
      ...buildShortcutDataProperties(models),
      ...buildShortcutHelperProperties(models),
      ...buildShortcutInteractionProperties(models.interactions),
      ...buildShortcutPropertyProperties(properties),
      ...buildShortcutRowStateProperties(models),
      ...buildShortcutUiStateProperties(models),
      ...buildShortcutUiViewProperties(models),
    };
  },
  notesTableShortcutsOptionsModule = {
    buildShortcutsOptions,
  };

export default notesTableShortcutsOptionsModule;
