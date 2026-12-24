import type { Dispatch, SetStateAction } from "react";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "./table-route";
import type DomainTypes from "../types/domain";
import noteRowsModule from "./note-rows";

interface SavedNoteListsInput {
  readonly movedToCollection: DomainTypes.Collection | undefined;
  readonly reorderedNotes: readonly DomainTypes.Note[] | undefined;
  readonly toastMessage: string | undefined;
  readonly updatedNote: DomainTypes.Note;
}

interface FinishedNoteSaveInput {
  readonly intent: "return" | "stay";
  readonly movedToCollection: DomainTypes.Collection | undefined;
  readonly updatedNote: DomainTypes.Note;
}

interface EditorNeighbours {
  readonly next: number | undefined;
  readonly previous: number | undefined;
}

interface SaveNoteContext {
  readonly currentRoute: TableRoute;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly navigateToTableRoute: (
    route: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowRouteActive: boolean;
}

const { emptyTableRoute } = tableRouteModule,
  { dropNoteAndRenumber } = noteRowsModule,
  createSlotFor = function createSlotFor(
    list: readonly DomainTypes.Note[],
    referenceId: number | undefined,
    mode: "after" | "before" | "end",
  ): number {
    if (referenceId === undefined) {
      return list.length;
    }

    const referenceIndex = list.findIndex((note) => note.id === referenceId);

    if (referenceIndex === -1) {
      return list.length;
    }

    if (mode === "after") {
      return referenceIndex + 1;
    }
    return referenceIndex;
  },
  createPositionModeFor = function createPositionModeFor(
    createAfterId: number | undefined,
    createPositionReferenceId: number | undefined,
  ): "after" | "before" | "end" {
    if (createAfterId !== undefined) {
      return "after";
    }
    if (createPositionReferenceId !== undefined) {
      return "before";
    }
    return "end";
  },
  // The note at `index` in the editor's list, wrapping around the ends (only the
  // Note editor wraps; the Table screen keeps its clamps).
  noteAtWrappedIndex = function noteAtWrappedIndex(
    list: readonly DomainTypes.Note[],
    index: number,
  ): DomainTypes.Note {
    const { length } = list;
    return list[((index % length) + length) % length];
  },
  neighbourIds = function neighbourIds(
    list: readonly DomainTypes.Note[],
    nextIndex: number,
    previousIndex: number,
  ): EditorNeighbours {
    return {
      next: noteAtWrappedIndex(list, nextIndex).id,
      previous: noteAtWrappedIndex(list, previousIndex).id,
    };
  },
  // The incoming Note would sit at `createSlotIndex`; "next" is the note
  // It lands before, or the first Note when it lands at the end.
  editorNeighbours = function editorNeighbours(
    list: readonly DomainTypes.Note[],
    createSlotIndex: number,
    editingIndex: number,
  ): EditorNeighbours {
    if (createSlotIndex >= 0) {
      if (list.length === 0) {
        return { next: undefined, previous: undefined };
      }
      return neighbourIds(list, createSlotIndex, createSlotIndex - 1);
    }
    if (editingIndex >= 0 && list.length > 1) {
      return neighbourIds(list, editingIndex + 1, editingIndex - 1);
    }
    return { next: undefined, previous: undefined };
  },
  discardPromptText = function discardPromptText(isCreate: boolean): {
    body: string;
    title: string;
  } {
    let titleValue = "Discard changes?",
      bodyValue = "Your changes will be lost.";
    if (isCreate) {
      titleValue = "Discard new note?";
      bodyValue = "Your new note will be lost.";
    }
    return { body: bodyValue, title: titleValue };
  },
  mergeSavedNote = function mergeSavedNote(
    updatedNote: DomainTypes.Note,
    current: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
    const isNoteExists = current.some((note) => note.id === updatedNote.id);
    if (isNoteExists) {
      return current.map((note) => {
        if (note.id === updatedNote.id) {
          return updatedNote;
        }
        return note;
      });
    }
    return [...current, updatedNote];
  },
  applyMovedNoteSave = function applyMovedNoteSave(
    input: SavedNoteListsInput,
    context: SaveNoteContext,
    movedToCollection: DomainTypes.Collection,
  ): void {
    context.setNotes((current) =>
      dropNoteAndRenumber(current, input.updatedNote.id),
    );
    context.setSelectedIds((current) =>
      current.filter((id) => id !== input.updatedNote.id),
    );
    context.showToast(
      input.toastMessage ?? `Moved to ${movedToCollection.name}.`,
    );
  },
  applySavedNoteLists = function applySavedNoteLists(
    input: SavedNoteListsInput,
    context: SaveNoteContext,
  ): void {
    const { movedToCollection, reorderedNotes, updatedNote } = input;
    if (movedToCollection) {
      applyMovedNoteSave(input, context, movedToCollection);
      return;
    }
    if (reorderedNotes) {
      context.setNotes(reorderedNotes);
      return;
    }
    context.setNotes((current) => mergeSavedNote(updatedNote, current));
  },
  navigateSavedOverlay = function navigateSavedOverlay(
    noteId: number,
    context: SaveNoteContext,
  ): void {
    if (context.slideshowRouteActive) {
      context.navigateToTableRoute(
        context.slideshowRoute(noteId, {
          overlayEdit: true,
          previewKind: context.currentRoute.previewKind,
        }),
        { replace: true },
      );
      return;
    }
    context.navigateToTableRoute({ kind: "edit", noteId }, { replace: true });
  },
  navigateSlideshowAfterSave = function navigateSlideshowAfterSave(
    noteId: number,
    context: SaveNoteContext,
  ): void {
    context.navigateToTableRoute(
      context.slideshowRoute(noteId, {
        previewKind: context.currentRoute.previewKind,
      }),
      { replace: true },
    );
  },
  finishNoteSave = function finishNoteSave(
    input: FinishedNoteSaveInput,
    context: SaveNoteContext,
  ): void {
    const { intent, movedToCollection, updatedNote } = input;
    if (intent === "stay" && !movedToCollection) {
      navigateSavedOverlay(updatedNote.id, context);
      return;
    }
    if (!movedToCollection && context.slideshowRouteActive) {
      navigateSlideshowAfterSave(updatedNote.id, context);
      return;
    }
    Reflect.set(context.deferredRowFocusNoteIdRef, "current", updatedNote.id);
    context.navigateToTableRoute(emptyTableRoute(), { replace: true });
  },
  editorControllerHelpers = {
    applySavedNoteLists,
    createPositionModeFor,
    createSlotFor,
    discardPromptText,
    editorNeighbours,
    finishNoteSave,
  };

export default editorControllerHelpers;
