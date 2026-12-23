import type NotesTableInteractionsResult from "./notes-table-interactions.types";
import type NotesTableProperties from "./notes-table.types";
import useNotesTableBulkInteractions from "./notes-table-bulk-interactions-hook";
import type useNotesTableController from "./notes-table-controller-hook";
import type useNotesTableData from "./notes-table-data-hook";
import useNotesTablePreviewInteractions from "./notes-table-preview-interactions-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";
import useTableReorder from "../lib/use-table-reorder";

interface NotesTableInteractionsOptions {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly props: Readonly<
    Pick<NotesTableProperties, "collectionId" | "isNewCollection">
  >;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

const useNotesTableInteractions = function useNotesTableInteractions({
  controller,
  data,
  props: { collectionId, isNewCollection = false },
  ui,
}: NotesTableInteractionsOptions): NotesTableInteractionsResult {
  const preview = useNotesTablePreviewInteractions({
      collectionId,
      controller,
      data,
      ui,
    }),
    bulk = useNotesTableBulkInteractions({
      collectionId,
      data,
      isNewCollection,
      preview,
      ui,
    }),
    {
      announceReorderBlock,
      canReorder,
      handleKeyboardReorder,
      handleReorder,
      handleRowReorder,
      handleSelectionReorder,
      handleUndoReorder,
      reorderAnnouncement,
      reorderLoading,
      reorderSaveInFlightRef,
      reorderUndo,
      reorderUndoAvailable,
    } = useTableReorder({
      collectionId,
      focusRowByNoteId: controller.focusRowByNoteId,
      focusedRowIdRef: controller.focusedRowIdRef,
      notes: data.notes,
      notesCollectionIdRef: data.notesCollectionIdRef,
      notesRef: data.notesRef,
      reorderRail: ui.reorderRail,
      selectedIdsRef: ui.selectedIdsRef,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
    });

  return {
    announceReorderBlock,
    applyOwnership: bulk.applyOwnership,
    applyTags: bulk.applyTags,
    bulkBarExitNoteId: preview.bulkBarExitNoteId,
    bulkOwnershipButtonRef: bulk.bulkOwnershipButtonRef,
    bulkTagsButtonRef: bulk.bulkTagsButtonRef,
    canReorder,
    changeSlideshowIndex: preview.changeSlideshowIndex,
    clearRowCursor: controller.clearRowCursor,
    closeEditorRef: bulk.closeEditorRef,
    closeOwnershipPanel: bulk.closeOwnershipPanel,
    closePreview: preview.closePreview,
    closeSlideshow: preview.closeSlideshow,
    closeTagsPanel: bulk.closeTagsPanel,
    createPositionMode: bulk.createPositionMode,
    createPositionReferenceId: bulk.createPositionReferenceId,
    currentEditingNotePosition: bulk.currentEditingNotePosition,
    editingNoteId: bulk.editingNoteId,
    editorOverlayOpen: bulk.editorOverlayOpen,
    focusRowActionsButtonByNoteId: preview.focusRowActionsButtonByNoteId,
    focusRowCheckboxByNoteId: preview.focusRowCheckboxByNoteId,
    guardEditorExit: bulk.guardEditorExit,
    handleAddBeforeEditingNote: bulk.handleAddBeforeEditingNote,
    handleBulkDelete: preview.handleBulkDelete,
    handleClearAllTags: bulk.handleClearAllTags,
    handleCopyNoteDetails: preview.handleCopyNoteDetails,
    handleDeleteEditingNote: bulk.handleDeleteEditingNote,
    handleDeleteNote: preview.handleDeleteNote,
    handleEditorDirtyChange: bulk.handleEditorDirtyChange,
    handleEditorImagePreviewChange: bulk.handleEditorImagePreviewChange,
    handleKeyboardReorder,
    handleMoveStayed: bulk.handleMoveStayed,
    handleReorder,
    handleRowReorder,
    handleSaveEditedNote: bulk.handleSaveEditedNote,
    handleSelectionReorder,
    handleUndoReorder,
    hideThumbPreview: preview.hideThumbPreview,
    jumpEditorToPosition: bulk.jumpEditorToPosition,
    jumpPreview: preview.jumpPreview,
    jumpToPreview: preview.jumpToPreview,
    landFocusAfterDelete: preview.landFocusAfterDelete,
    movePreview: preview.movePreview,
    moveRequest: bulk.moveRequest,
    moveRowFocus: preview.moveRowFocus,
    navigateToAdjacentEdit: bulk.navigateToAdjacentEdit,
    navigateToTableRoute: preview.navigateToTableRoute,
    nextEditingNoteId: bulk.nextEditingNoteId,
    openCreateNote: bulk.openCreateNote,
    openCreateNoteAfter: bulk.openCreateNoteAfter,
    openCreateNoteOverSlideshow: bulk.openCreateNoteOverSlideshow,
    openEditor: bulk.openEditor,
    openMoveForNote: bulk.openMoveForNote,
    openMoveForSelection: bulk.openMoveForSelection,
    openPreview: preview.openPreview,
    openSlideshow: preview.openSlideshow,
    ownershipError: bulk.ownershipError,
    ownershipOpen: bulk.ownershipOpen,
    ownershipSaving: bulk.ownershipSaving,
    pageTable: preview.pageTable,
    pendingSlideshowLandingRef: preview.pendingSlideshowLandingRef,
    previousEditingNoteId: bulk.previousEditingNoteId,
    reorderAnnouncement,
    reorderLoading,
    reorderSaveInFlightRef,
    reorderUndo,
    reorderUndoAvailable,
    resetEditorOverlayScroll: bulk.resetEditorOverlayScroll,
    setMoveRequest: bulk.setMoveRequest,
    setThumbPreviewState: preview.setThumbPreviewState,
    showThumbPreview: preview.showThumbPreview,
    slideshowFilterConditions: preview.slideshowFilterConditions,
    slideshowIndex: preview.slideshowIndex,
    slideshowNotes: preview.slideshowNotes,
    slideshowOpen: preview.slideshowOpen,
    slideshowRoute: preview.slideshowRoute,
    slideshowRouteActive: preview.slideshowRouteActive,
    tagVocabulary: bulk.tagVocabulary,
    tagVocabularyError: bulk.tagVocabularyError,
    tagVocabularyLoading: bulk.tagVocabularyLoading,
    tagsError: bulk.tagsError,
    tagsOpen: bulk.tagsOpen,
    tagsSaving: bulk.tagsSaving,
    thumbPreviewElementMapRef: preview.thumbPreviewElementMapRef,
    thumbPreviewState: preview.thumbPreviewState,
    toggleOwnershipPanel: bulk.toggleOwnershipPanel,
    toggleTagsPanel: bulk.toggleTagsPanel,
    totalNotesInEditorList: bulk.totalNotesInEditorList,
  };
};

export default useNotesTableInteractions;
