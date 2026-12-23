import { type RefObject, useRef } from "react";
import tableRouteModule, { type TableRoute } from "./table-route";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import editorControllerHelpers from "./use-note-editor-controller-helpers";

interface UseEditorStateOptions {
  readonly currentRoute: TableRoute;
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowRouteActive: boolean;
}

interface EditorControllerState {
  readonly closeEditorReference: RefObject<(() => void) | undefined>;
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
  readonly createSlotIndex: number;
  readonly creatingNote: boolean;
  readonly currentEditingNotePosition: number | undefined;
  readonly editingNoteId: number | undefined;
  readonly editorDirtyReference: RefObject<boolean>;
  readonly editorImagePreviewOpenReference: RefObject<boolean>;
  readonly editorList: readonly DomainTypes.Note[];
  readonly editorOverlayOpen: boolean;
  readonly editingNoteIndex: number;
  readonly nextEditingNoteId: number | undefined;
  readonly previousEditingNoteId: number | undefined;
  readonly totalNotesInEditorList: number;
}

const { isCreateRoute, isEditNoteRoute } = tableRouteModule,
  { createPositionModeFor, createSlotFor, editorNeighbours } =
    editorControllerHelpers,
  useEditorState = function useEditorState({
    currentRoute,
    notes,
    orderedNotes,
    slideshowNotes,
    slideshowRouteActive,
  }: UseEditorStateOptions): EditorControllerState {
    const creatingNote = isCreateRoute(currentRoute),
      editingNoteId = chooseLazy(
        isEditNoteRoute(currentRoute),
        () => currentRoute.noteId,
        (): undefined => {},
      ),
      // The editor is a modal overlay: while it is open, the table and the
      // Slideshow behind it must not be reachable, so a stray Tab cannot click
      // "Edit note", the toolbar, or a row and discard unsaved work silently.
      editorOverlayOpen = editingNoteId !== undefined || creatingNote,
      createAfterId = chooseLazy(
        creatingNote &&
          currentRoute.afterId !== undefined &&
          notes.some((note) => note.id === currentRoute.afterId),
        () => currentRoute.afterId,
        (): undefined => {},
      ),
      createBeforeId = chooseLazy(
        creatingNote &&
          currentRoute.beforeId !== undefined &&
          notes.some((note) => note.id === currentRoute.beforeId),
        () => currentRoute.beforeId,
        (): undefined => {},
      ),
      createOverlayReferenceId = chooseLazy(
        creatingNote &&
          currentRoute.overlayCreate &&
          slideshowNotes.some((note) => note.id === currentRoute.noteId),
        () => currentRoute.noteId,
        (): undefined => {},
      ),
      createPositionReferenceId =
        createAfterId ?? createBeforeId ?? createOverlayReferenceId,
      createPositionMode: "after" | "before" | "end" = createPositionModeFor(
        createAfterId,
        createPositionReferenceId,
      ),
      // The Note editor counts and navigates within the list it was opened from:
      // The slideshow's frozen list when opened over it, the current table view
      // Otherwise. This is what makes "5" mean the same thing in both places.
      editorList = chooseLazy(
        slideshowRouteActive && slideshowNotes.length > 0,
        () => slideshowNotes,
        () => orderedNotes,
      ),
      editingNoteIndex = chooseLazy(
        editingNoteId,
        () => editorList.findIndex((note) => note.id === editingNoteId),
        () => -1,
      ),
      // Where the incoming Note will sit: before or after the reference Note, or
      // At the end of the list.
      createSlotIndex = chooseLazy(
        creatingNote,
        () => {
          const returnValue = createSlotFor(
            editorList,
            createPositionReferenceId,
            createPositionMode,
          );
          return returnValue;
        },
        () => -1,
      ),
      // The arrows and typed jumps move relative to that slot, wrapping around the
      // Ends exactly as edit mode does.
      editorNavigation = editorNeighbours(
        editorList,
        createSlotIndex,
        editingNoteIndex,
      ),
      previousEditingNoteId = editorNavigation.previous,
      nextEditingNoteId = editorNavigation.next,
      currentEditingNotePosition = chooseLazy(
        editingNoteIndex >= 0,
        () => editingNoteIndex + 1,
        (): undefined => {},
      ),
      totalNotesInEditorList = editorList.length,
      editorDirtyReference = useRef<boolean>(false),
      // Whether the Note editor's Image popover is the layer holding Escape.
      editorImagePreviewOpenReference = useRef<boolean>(false),
      closeEditorReference = useRef<(() => void) | undefined>(undefined);
    return {
      closeEditorReference,
      createPositionMode,
      createPositionReferenceId,
      createSlotIndex,
      creatingNote,
      currentEditingNotePosition,
      editingNoteId,
      editingNoteIndex,
      editorDirtyReference,
      editorImagePreviewOpenReference,
      editorList,
      editorOverlayOpen,
      nextEditingNoteId,
      previousEditingNoteId,
      totalNotesInEditorList,
    };
  },
  editorControllerStateModule = {
    useEditorState,
  };

export default editorControllerStateModule;
