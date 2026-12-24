import type { Dispatch, SetStateAction } from "react";
import type { TableRoute, TableRouteInput } from "./table-route";
import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "./note-form";
import editorControllerHelpers from "./use-note-editor-controller-helpers";

interface EditorActionsContext {
  readonly currentRoute: TableRoute;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly editingNoteId: number | undefined;
  readonly editorDirtyReference: LockedReferenceObject<boolean>;
  readonly guardEditorExit: (action: () => void) => void;
  readonly handleDeleteNote: (
    noteId: number,
    options?: { readonly fromSlideshow?: boolean },
  ) => Promise<boolean>;
  readonly navigateToTableRoute: (
    route: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly openCreateNoteBefore: (referenceNoteId: number) => void;
  readonly openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowRouteActive: boolean;
}

interface EditorActionsHandlers {
  readonly handleAddBeforeEditingNote: () => void;
  readonly handleDeleteEditingNote: () => Promise<void>;
  readonly handleSaveEditedNote: (result: SaveSuccessResult) => void;
}

interface EditorSaveContext {
  readonly currentRoute: TableRoute;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly navigateToTableRoute: EditorActionsContext["navigateToTableRoute"];
  readonly setNotes: EditorActionsContext["setNotes"];
  readonly setSelectedIds: EditorActionsContext["setSelectedIds"];
  readonly showToast: EditorActionsContext["showToast"];
  readonly slideshowRoute: EditorActionsContext["slideshowRoute"];
  readonly slideshowRouteActive: boolean;
}

const { applySavedNoteLists, finishNoteSave } = editorControllerHelpers,
  saveContextFor = function saveContextFor(
    context: EditorActionsContext,
  ): EditorSaveContext {
    return {
      currentRoute: context.currentRoute,
      deferredRowFocusNoteIdRef: context.deferredRowFocusNoteIdRef,
      navigateToTableRoute: context.navigateToTableRoute,
      setNotes: context.setNotes,
      setSelectedIds: context.setSelectedIds,
      showToast: context.showToast,
      slideshowRoute: context.slideshowRoute,
      slideshowRouteActive: context.slideshowRouteActive,
    };
  },
  saveEditedNote = function saveEditedNote(
    context: EditorActionsContext,
    {
      collection: movedToCollection,
      intent,
      message: toastMessage,
      note: updatedNote,
      reorderedNotes,
    }: SaveSuccessResult,
  ): void {
    const saveContext = saveContextFor(context);
    Reflect.set(context.editorDirtyReference, "current", false);
    applySavedNoteLists(
      { movedToCollection, reorderedNotes, toastMessage, updatedNote },
      saveContext,
    );
    finishNoteSave({ intent, movedToCollection, updatedNote }, saveContext);
  },
  deleteEditingNote = async function deleteEditingNote(
    context: EditorActionsContext,
  ): Promise<void> {
    if (context.editingNoteId === undefined) {
      return;
    }
    // Clear the dirty flag for the hand-off so closing the editor cannot trip
    // The discard guard; restore it if the delete is cancelled or fails.
    const { current: wasDirty } = context.editorDirtyReference;
    Reflect.set(context.editorDirtyReference, "current", false);
    if (
      !(await context.handleDeleteNote(context.editingNoteId, {
        fromSlideshow: context.slideshowRouteActive,
      }))
    ) {
      Reflect.set(context.editorDirtyReference, "current", wasDirty);
    }
  },
  addBeforeEditingNote = function addBeforeEditingNote(
    context: EditorActionsContext,
  ): void {
    const { editingNoteId } = context;
    if (editingNoteId === undefined) {
      return;
    }
    context.guardEditorExit(() => {
      if (context.slideshowRouteActive) {
        context.openCreateNoteOverSlideshow(editingNoteId);
        return;
      }
      context.openCreateNoteBefore(editingNoteId);
    });
  },
  // The editor's Delete removes the note it is showing. The landing is owned by
  // `handleDeleteNote`: it records the intended slide and lets the route-sync
  // Effect move there, so the delete never races the effect with a second
  // Route write.
  useEditorActions = function useEditorActions(
    context: EditorActionsContext,
  ): EditorActionsHandlers {
    return {
      handleAddBeforeEditingNote: (): void => {
        addBeforeEditingNote(context);
      },
      handleDeleteEditingNote: async (): Promise<void> =>
        deleteEditingNote(context),
      handleSaveEditedNote: (result): void => {
        saveEditedNote(context, result);
      },
    };
  },
  editorActionsModule = {
    useEditorActions,
  };

export default editorActionsModule;
