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

const { applySavedNoteLists, finishNoteSave } = editorControllerHelpers,
  useEditorActions = function useEditorActions(
    context: EditorActionsContext,
  ): EditorActionsHandlers {
    const {
        currentRoute,
        deferredRowFocusNoteIdRef,
        editingNoteId,
        editorDirtyReference,
        guardEditorExit,
        handleDeleteNote,
        navigateToTableRoute,
        openCreateNoteBefore,
        openCreateNoteOverSlideshow,
        setNotes,
        setSelectedIds,
        showToast,
        slideshowRoute,
        slideshowRouteActive,
      } = context,
      handleSaveEditedNote = function handleSaveEditedNote({
        collection: movedToCollection,
        intent,
        message: toastMessage,
        note: updatedNote,
        reorderedNotes,
      }: SaveSuccessResult): void {
        const saveContext = {
          currentRoute,
          deferredRowFocusNoteIdRef,
          navigateToTableRoute,
          setNotes,
          setSelectedIds,
          showToast,
          slideshowRoute,
          slideshowRouteActive,
        };
        Reflect.set(editorDirtyReference, "current", false);
        applySavedNoteLists(
          { movedToCollection, reorderedNotes, toastMessage, updatedNote },
          saveContext,
        );
        finishNoteSave({ intent, movedToCollection, updatedNote }, saveContext);
      },
      // The editor's Delete removes the note it is showing. The landing is owned by
      // `handleDeleteNote`: it records the intended slide and lets the route-sync
      // Effect move there, so the delete never races the effect with a second
      // Route write.
      handleDeleteEditingNote =
        async function handleDeleteEditingNote(): Promise<void> {
          if (editingNoteId === undefined) {
            return;
          }

          // Clear the dirty flag for the hand-off so closing the editor cannot trip
          // The discard guard; restore it if the delete is cancelled or fails.
          const wasDirty = editorDirtyReference.current;
          Reflect.set(editorDirtyReference, "current", false);

          {
            const deleted = await handleDeleteNote(editingNoteId, {
              fromSlideshow: slideshowRouteActive,
            });

            if (!deleted) {
              Reflect.set(editorDirtyReference, "current", wasDirty);
            }
          }
        },
      // The editor's Add before opens create mode positioned ahead of the note
      // Being edited, in whichever screen the editor was opened over. Opening the
      // Form discards unsaved changes, so it goes through the same guard as the
      // Other exits.
      handleAddBeforeEditingNote = function handleAddBeforeEditingNote(): void {
        if (editingNoteId === undefined) {
          return;
        }

        guardEditorExit(() => {
          if (slideshowRouteActive) {
            openCreateNoteOverSlideshow(editingNoteId);
            return;
          }

          openCreateNoteBefore(editingNoteId);
        });
      };
    return {
      handleAddBeforeEditingNote,
      handleDeleteEditingNote,
      handleSaveEditedNote,
    };
  },
  editorActionsModule = {
    useEditorActions,
  };

export default editorActionsModule;
