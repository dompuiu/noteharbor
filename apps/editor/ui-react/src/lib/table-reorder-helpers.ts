import noteRunsModule, { type NoteRun } from "./note-runs";
import type DomainTypes from "../types/domain";

interface KeyboardRunTarget {
  readonly focusNoteId: number | undefined;
  readonly run: NoteRun;
}

interface ReorderForManualDropOptions {
  readonly currentNotes: readonly DomainTypes.Note[];
  readonly draggedNoteId: number;
  readonly placement: "before" | "after";
  readonly targetNoteId: number | undefined;
}

interface ManualDropPosition {
  readonly insertIndex: number;
  readonly startIndex: number;
}

interface ResolveKeyboardRunOptions {
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly currentNotes: readonly DomainTypes.Note[];
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly selectedIds: readonly number[];
}

const { rowRunAt, selectedRunFor } = noteRunsModule,
  clearTimer = function clearTimer(
    timer: Readonly<ReturnType<typeof setTimeout>> | undefined,
  ): void {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  },
  placementOffset = function placementOffset(
    placement: "before" | "after",
  ): number {
    if (placement === "after") {
      return 1;
    }
    return 0;
  },
  moveNoteInList = function moveNoteInList(
    currentNotes: readonly DomainTypes.Note[],
    startIndex: number,
    insertIndex: number,
  ): readonly DomainTypes.Note[] | undefined {
    const nextNotes = [...currentNotes],
      movedNote = nextNotes.splice(startIndex, 1).at(0);

    if (!movedNote) {
      return undefined;
    }

    nextNotes.splice(insertIndex, 0, movedNote);
    return nextNotes;
  },
  selectionFocusNoteId = function selectionFocusNoteId(
    currentNotes: readonly DomainTypes.Note[],
    run: NoteRun,
    focusedRowIdReference: LockedReferenceObject<number | undefined>,
  ): number | undefined {
    const cursorId = focusedRowIdReference.current,
      cursorIndex = currentNotes.findIndex((note) => note.id === cursorId),
      isCursorInRun = cursorIndex >= run.start && cursorIndex <= run.end;
    if (isCursorInRun) {
      return cursorId;
    }
    return currentNotes[run.start].id;
  },
  resolveSelectedKeyboardRun = function resolveSelectedKeyboardRun(
    options: ResolveKeyboardRunOptions,
  ): KeyboardRunTarget | undefined {
    const run = selectedRunFor(
      options.currentNotes,
      new Set(options.selectedIds),
    );
    if (!run) {
      options.announceReorderBlock("Select a continuous range to reorder");
      return undefined;
    }
    return {
      focusNoteId: selectionFocusNoteId(
        options.currentNotes,
        run,
        options.focusedRowIdRef,
      ),
      run,
    };
  },
  resolveUnselectedKeyboardRun = function resolveUnselectedKeyboardRun(
    currentNotes: readonly DomainTypes.Note[],
    focusedRowIdReference: LockedReferenceObject<number | undefined>,
  ): KeyboardRunTarget | undefined {
    // No selection: the focused row is the unit.
    const cursorId = focusedRowIdReference.current,
      index = currentNotes.findIndex((note) => note.id === cursorId);

    if (index === -1) {
      return undefined;
    }

    return { focusNoteId: cursorId, run: rowRunAt(currentNotes, index) };
  },
  resolveKeyboardRun = function resolveKeyboardRun({
    announceReorderBlock,
    currentNotes,
    focusedRowIdRef: focusedRowIdReference,
    selectedIds,
  }: ResolveKeyboardRunOptions): KeyboardRunTarget | undefined {
    if (selectedIds.length > 0) {
      // A selection is the command's scope, exactly like the bar.
      return resolveSelectedKeyboardRun({
        announceReorderBlock,
        currentNotes,
        focusedRowIdRef: focusedRowIdReference,
        selectedIds,
      });
    }
    return resolveUnselectedKeyboardRun(currentNotes, focusedRowIdReference);
  },
  manualDropInsertIndex = function manualDropInsertIndex(
    startIndex: number,
    targetIndex: number,
    placement: "before" | "after",
  ): number {
    const rawInsertIndex = targetIndex + placementOffset(placement);

    if (startIndex < rawInsertIndex) {
      return rawInsertIndex - 1;
    }
    return rawInsertIndex;
  },
  findNoteIndex = function findNoteIndex(
    notes: readonly DomainTypes.Note[],
    noteId: number | undefined,
  ): number {
    return notes.findIndex((note) => note.id === noteId);
  },
  isSameManualDropEdge = function isSameManualDropEdge(
    startIndex: number,
    targetIndex: number,
    placement: "before" | "after",
  ): boolean {
    return (
      (placement === "before" && startIndex === targetIndex) ||
      (placement === "after" && startIndex === targetIndex + 1)
    );
  },
  resolveManualDropPosition = function resolveManualDropPosition(
    options: ReorderForManualDropOptions,
  ): ManualDropPosition | undefined {
    const { currentNotes, draggedNoteId, placement, targetNoteId } = options,
      startIndex = findNoteIndex(currentNotes, draggedNoteId),
      targetIndex = findNoteIndex(currentNotes, targetNoteId);

    if (
      startIndex === -1 ||
      targetIndex === -1 ||
      isSameManualDropEdge(startIndex, targetIndex, placement)
    ) {
      return undefined;
    }
    return {
      insertIndex: manualDropInsertIndex(startIndex, targetIndex, placement),
      startIndex,
    };
  },
  reorderForManualDrop = function reorderForManualDrop(
    options: ReorderForManualDropOptions,
  ): readonly DomainTypes.Note[] | undefined {
    const position = resolveManualDropPosition(options);
    if (!position) {
      return undefined;
    }
    return moveNoteInList(
      options.currentNotes,
      position.startIndex,
      position.insertIndex,
    );
  },
  tableReorderHelpersModule = {
    clearTimer,
    reorderForManualDrop,
    resolveKeyboardRun,
  };

export default tableReorderHelpersModule;
