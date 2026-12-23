import type DomainTypes from "../types/domain";

interface DeleteFocus {
  readonly rowNoteId: number | undefined;
  readonly emptiesView: boolean;
}

interface FocusCursor {
  readonly requestFocus: (
    noteId: number,
    options: { readonly after?: () => void; readonly selector: string },
  ) => void;
}

interface UseTableCommandsOptions {
  readonly activeNoteId: number | undefined;
  readonly cursor: FocusCursor;
  readonly deferredAnchorFocusRef: LockedReferenceObject<boolean>;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
    readonly reset: () => void;
  } | null>;
  readonly focusTableAnchor: () => void;
  readonly moveCursorFocus: (
    offset: number,
    options: {
      readonly onAfterFocus?: (noteId: number) => void;
      readonly onBeforeFirst: () => void;
    },
  ) => void;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly pageCursor: (
    direction: number,
    options: { readonly onAfterFocus?: (noteId: number) => void },
  ) => void;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
}

// The filter, focus and paging commands the screen's chrome calls. Each one
// Keeps its existing contract: Reset view leaves the column choice alone, a
// Delete asks the next list to land the cursor, and a bar exit falls back to
// The selection when no row cursor is painted.
const useTableCommands = function useTableCommands({
  activeNoteId,
  cursor,
  deferredAnchorFocusRef,
  deferredRowFocusNoteIdRef,
  filterBarRef,
  focusTableAnchor,
  moveCursorFocus,
  orderedNotes,
  pageCursor,
  selectedIdsRef,
}: UseTableCommandsOptions): {
  bulkBarExitNoteId: () => number | undefined;
  focusRowActionsButtonByNoteId: (noteId: number | undefined) => void;
  focusRowCheckboxByNoteId: (noteId: number | undefined) => void;
  landFocusAfterDelete: ({ rowNoteId, emptiesView }: DeleteFocus) => void;
  moveRowFocus: (
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  pageTable: (
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
} {
  const landFocusAfterDelete = function landFocusAfterDelete({
      rowNoteId,
      emptiesView,
    }: DeleteFocus): void {
      if (rowNoteId !== undefined) {
        Reflect.set(deferredRowFocusNoteIdRef, "current", rowNoteId);
      } else if (emptiesView) {
        Reflect.set(deferredAnchorFocusRef, "current", true);
      }
    },
    // The row a bar exit returns to: the live keyboard cursor when it still
    // Exists, otherwise the row selected most recently (the end of the
    // Selection array, which is also the checkbox the user touched last).
    bulkBarExitNoteId = function bulkBarExitNoteId(): number | undefined {
      if (
        activeNoteId !== undefined &&
        orderedNotes.some((note) => note.id === activeNoteId)
      ) {
        return activeNoteId;
      }

      const ids = selectedIdsRef.current;
      return ids.at(-1) ?? undefined;
    },
    focusRowControlByNoteId = function focusRowControlByNoteId(
      noteId: number | undefined,
      selector: string,
    ): void {
      if (
        noteId === undefined ||
        orderedNotes.every((note) => note.id !== noteId)
      ) {
        focusTableAnchor();
        return;
      }

      // A mounted row focuses its control at once; a virtualized one scrolls in
      // And lets the row ref callback finish the focus when it mounts.
      cursor.requestFocus(noteId, { selector });
    },
    focusRowCheckboxByNoteId = function focusRowCheckboxByNoteId(
      noteId: number | undefined,
    ): void {
      focusRowControlByNoteId(noteId, 'input[type="checkbox"]');
    },
    focusRowActionsButtonByNoteId = function focusRowActionsButtonByNoteId(
      noteId: number | undefined,
    ): void {
      focusRowControlByNoteId(noteId, 'button[aria-haspopup="menu"]');
    },
    moveRowFocus = function moveRowFocus(
      offset: number,
      onAfterFocus?: (noteId: number) => void,
    ): void {
      moveCursorFocus(offset, {
        onAfterFocus,
        onBeforeFirst: () => filterBarRef.current?.focus(),
      });
    },
    pageTable = function pageTable(
      direction: number,
      onAfterFocus?: (noteId: number) => void,
    ): void {
      pageCursor(direction, { onAfterFocus });
    };

  return {
    bulkBarExitNoteId,
    focusRowActionsButtonByNoteId,
    focusRowCheckboxByNoteId,
    landFocusAfterDelete,
    moveRowFocus,
    pageTable,
  };
};

export default useTableCommands;
