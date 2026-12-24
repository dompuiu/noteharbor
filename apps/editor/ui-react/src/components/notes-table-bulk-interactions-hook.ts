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

type BulkNoteEditingOptions = Parameters<typeof useBulkNoteEditing>[0];
type EditorControllerOptions = Parameters<typeof useNoteEditorController>[0];
type EditorUiOptions = Pick<
  EditorControllerOptions,
  | "confirmOpenRef"
  | "currentRoute"
  | "deferredRowFocusNoteIdRef"
  | "editorCloseFocusRef"
  | "editorOverlayRef"
  | "isNewCollection"
  | "lastRowFocusNoteIdRef"
  | "requestConfirmation"
>;
type EditorNoteOptions = Pick<
  EditorControllerOptions,
  | "notes"
  | "orderedNotes"
  | "setActionError"
  | "setNotes"
  | "setSelectedIds"
  | "showToast"
>;
type EditorPreviewOptions = Pick<
  EditorControllerOptions,
  | "handleDeleteNote"
  | "navigateToTableRoute"
  | "slideshowNotes"
  | "slideshowRoute"
  | "slideshowRouteActive"
>;

const createNotesRemovedHandler = function createNotesRemovedHandler(
    ui: BulkEditorInteractionsOptions["ui"],
  ): BulkNoteEditingOptions["onNotesRemoved"] {
    return function handleNotesRemoved(noteIds): void {
      ui.setRemovedNoteIds((current) => {
        const nextIds = new Set(current);
        for (const noteId of noteIds) {
          nextIds.add(noteId);
        }
        return [...nextIds];
      });
    };
  },
  createShowToastHandler = function createShowToastHandler(
    data: BulkEditorInteractionsOptions["data"],
  ): (message: LockedReactNode) => void {
    return function handleShowToast(message): void {
      data.toastRef.current?.show(message);
    };
  },
  buildBulkNoteEditingOptions = function buildBulkNoteEditingOptions(
    options: BulkEditorInteractionsOptions,
  ): BulkNoteEditingOptions {
    const { collectionId, data, ui } = options;
    return {
      canMoveNotes: ui.canMoveNotes,
      clearSelection: ui.clearSelection,
      collectionId,
      loadNotes: data.loadNotes,
      onNotesRemoved: createNotesRemovedHandler(ui),
      orderedNotes: ui.orderedNotes,
      requestConfirmation: ui.requestConfirmation,
      selectedIds: ui.selectedIds,
      selectedIdsRef: ui.selectedIdsRef,
      selectedNotes: ui.selectedNotes,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
      showToast: createShowToastHandler(data),
    };
  },
  buildEditorUiOptions = function buildEditorUiOptions(
    options: BulkEditorInteractionsOptions,
  ): EditorUiOptions {
    const { data, ui } = options;
    return {
      confirmOpenRef: ui.confirmOpenRef,
      currentRoute: data.currentRoute,
      deferredRowFocusNoteIdRef: data.deferredRowFocusNoteIdRef,
      editorCloseFocusRef: data.editorCloseFocusRef,
      editorOverlayRef: data.editorOverlayRef,
      isNewCollection: options.isNewCollection,
      lastRowFocusNoteIdRef: data.lastRowFocusNoteIdRef,
      requestConfirmation: ui.requestConfirmation,
    };
  },
  buildEditorNoteOptions = function buildEditorNoteOptions(
    options: BulkEditorInteractionsOptions,
  ): EditorNoteOptions {
    const { data, ui } = options;
    return {
      notes: data.notes,
      orderedNotes: ui.orderedNotes,
      setActionError: data.setActionError,
      setNotes: data.setNotes,
      setSelectedIds: ui.setSelectedIds,
      showToast: createShowToastHandler(data),
    };
  },
  buildEditorPreviewOptions = function buildEditorPreviewOptions(
    options: BulkEditorInteractionsOptions,
  ): EditorPreviewOptions {
    const { preview } = options;
    return {
      handleDeleteNote: preview.handleDeleteNote,
      navigateToTableRoute: preview.navigateToTableRoute,
      slideshowNotes: preview.slideshowNotes,
      slideshowRoute: preview.slideshowRoute,
      slideshowRouteActive: preview.slideshowRouteActive,
    };
  },
  buildEditorControllerOptions = function buildEditorControllerOptions(
    options: BulkEditorInteractionsOptions,
  ): EditorControllerOptions {
    return {
      ...buildEditorNoteOptions(options),
      ...buildEditorPreviewOptions(options),
      ...buildEditorUiOptions(options),
    };
  },
  useNotesTableBulkInteractions = function useNotesTableBulkInteractions(
    options: BulkEditorInteractionsOptions,
  ): BulkEditorInteractionsResult {
    const bulkEditing = useBulkNoteEditing(
        buildBulkNoteEditingOptions(options),
      ),
      editorController = useNoteEditorController(
        buildEditorControllerOptions(options),
      );
    return { ...bulkEditing, ...editorController };
  };

export default useNotesTableBulkInteractions;
