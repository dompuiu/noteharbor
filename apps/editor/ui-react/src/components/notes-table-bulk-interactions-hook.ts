import type NotesTableInteractionsResult from "./notes-table-interactions.types";
import useBulkNoteEditing from "../lib/use-bulk-note-editing";
import useNoteEditorController from "../lib/use-note-editor-controller";
import type useNotesTableData from "./notes-table-data-hook";
import type useNotesTableUiState from "./notes-table-ui-hook";

interface BulkEditorInteractionsOptions {
  readonly collectionId: number | undefined;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly isNewCollection: boolean;
  readonly preview: Readonly<
    Pick<
      NotesTableInteractionsResult,
      | "handleDeleteNote"
      | "navigateToTableRoute"
      | "slideshowNotes"
      | "slideshowRoute"
      | "slideshowRouteActive"
    >
  >;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

type BulkEditorInteractionsResult = Pick<
  NotesTableInteractionsResult,
  | "applyOwnership"
  | "applyTags"
  | "bulkOwnershipButtonRef"
  | "bulkTagsButtonRef"
  | "closeEditorRef"
  | "closeOwnershipPanel"
  | "closeTagsPanel"
  | "createPositionMode"
  | "createPositionReferenceId"
  | "currentEditingNotePosition"
  | "editingNoteId"
  | "editorOverlayOpen"
  | "guardEditorExit"
  | "handleAddBeforeEditingNote"
  | "handleClearAllTags"
  | "handleDeleteEditingNote"
  | "handleEditorDirtyChange"
  | "handleEditorImagePreviewChange"
  | "handleMoveStayed"
  | "handleSaveEditedNote"
  | "jumpEditorToPosition"
  | "moveRequest"
  | "navigateToAdjacentEdit"
  | "nextEditingNoteId"
  | "openCreateNote"
  | "openCreateNoteAfter"
  | "openCreateNoteOverSlideshow"
  | "openEditor"
  | "openMoveForNote"
  | "openMoveForSelection"
  | "ownershipError"
  | "ownershipOpen"
  | "ownershipSaving"
  | "previousEditingNoteId"
  | "resetEditorOverlayScroll"
  | "setMoveRequest"
  | "tagVocabulary"
  | "tagVocabularyError"
  | "tagVocabularyLoading"
  | "tagsError"
  | "tagsOpen"
  | "tagsSaving"
  | "toggleOwnershipPanel"
  | "toggleTagsPanel"
  | "totalNotesInEditorList"
>;

const useNotesTableBulkInteractions = function useNotesTableBulkInteractions({
  collectionId,
  data,
  isNewCollection,
  preview,
  ui,
}: BulkEditorInteractionsOptions): BulkEditorInteractionsResult {
  const {
      handleDeleteNote,
      navigateToTableRoute,
      slideshowNotes,
      slideshowRoute,
      slideshowRouteActive,
    } = preview,
    {
      applyOwnership,
      applyTags,
      bulkOwnershipButtonRef,
      bulkTagsButtonRef,
      closeOwnershipPanel,
      closeTagsPanel,
      handleClearAllTags,
      handleMoveStayed,
      moveRequest,
      openMoveForNote,
      openMoveForSelection,
      ownershipError,
      ownershipOpen,
      ownershipSaving,
      setMoveRequest,
      tagVocabulary,
      tagVocabularyError,
      tagVocabularyLoading,
      tagsError,
      tagsOpen,
      tagsSaving,
      toggleOwnershipPanel,
      toggleTagsPanel,
    } = useBulkNoteEditing({
      canMoveNotes: ui.canMoveNotes,
      clearSelection: ui.clearSelection,
      collectionId,
      loadNotes: data.loadNotes,
      onNotesRemoved: (noteIds) => {
        ui.setRemovedNoteIds((current) => {
          const nextIds = new Set(current);
          for (const noteId of noteIds) {
            nextIds.add(noteId);
          }
          return [...nextIds];
        });
      },
      orderedNotes: ui.orderedNotes,
      requestConfirmation: ui.requestConfirmation,
      selectedIds: ui.selectedIds,
      selectedIdsRef: ui.selectedIdsRef,
      selectedNotes: ui.selectedNotes,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
      showToast: (message) => data.toastRef.current?.show(message),
    }),
    {
      closeEditorRef,
      createPositionMode,
      createPositionReferenceId,
      currentEditingNotePosition,
      editingNoteId,
      editorOverlayOpen,
      guardEditorExit,
      handleAddBeforeEditingNote,
      handleDeleteEditingNote,
      handleEditorDirtyChange,
      handleEditorImagePreviewChange,
      handleSaveEditedNote,
      jumpEditorToPosition,
      navigateToAdjacentEdit,
      nextEditingNoteId,
      openCreateNote,
      openCreateNoteAfter,
      openCreateNoteOverSlideshow,
      openEditor,
      previousEditingNoteId,
      resetEditorOverlayScroll,
      totalNotesInEditorList,
    } = useNoteEditorController({
      confirmOpenRef: ui.confirmOpenRef,
      currentRoute: data.currentRoute,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      editorCloseFocusRef: data.editorCloseFocusRef,
      editorOverlayRef: data.editorOverlayRef,
      handleDeleteNote,
      isNewCollection,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      navigateToTableRoute,
      notes: data.notes,
      orderedNotes: ui.orderedNotes,
      requestConfirmation: ui.requestConfirmation,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
      setSelectedIds: ui.setSelectedIds,
      showToast: (message) => data.toastRef.current?.show(message),
      slideshowNotes,
      slideshowRoute,
      slideshowRouteActive,
    });

  return {
    applyOwnership,
    applyTags,
    bulkOwnershipButtonRef,
    bulkTagsButtonRef,
    closeEditorRef,
    closeOwnershipPanel,
    closeTagsPanel,
    createPositionMode,
    createPositionReferenceId,
    currentEditingNotePosition,
    editingNoteId,
    editorOverlayOpen,
    guardEditorExit,
    handleAddBeforeEditingNote,
    handleClearAllTags,
    handleDeleteEditingNote,
    handleEditorDirtyChange,
    handleEditorImagePreviewChange,
    handleMoveStayed,
    handleSaveEditedNote,
    jumpEditorToPosition,
    moveRequest,
    navigateToAdjacentEdit,
    nextEditingNoteId,
    openCreateNote,
    openCreateNoteAfter,
    openCreateNoteOverSlideshow,
    openEditor,
    openMoveForNote,
    openMoveForSelection,
    ownershipError,
    ownershipOpen,
    ownershipSaving,
    previousEditingNoteId,
    resetEditorOverlayScroll,
    setMoveRequest,
    tagVocabulary,
    tagVocabularyError,
    tagVocabularyLoading,
    tagsError,
    tagsOpen,
    tagsSaving,
    toggleOwnershipPanel,
    toggleTagsPanel,
    totalNotesInEditorList,
  };
};

export default useNotesTableBulkInteractions;
