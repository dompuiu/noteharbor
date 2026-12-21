import type DomainTypes from "../types/domain";
import type { RefObject } from "react";

interface DeleteFocus {
  rowNoteId: number | undefined;
  emptiesView: boolean;
}

interface FocusCursor {
  requestFocus: (
    noteId: number,
    options: { after?: () => void; selector: string },
  ) => void;
}

interface UseTableCommandsOptions {
  activeNoteId: number | undefined;
  cursor: FocusCursor;
  deferredAnchorFocusRef: RefObject<boolean>;
  deferredRowFocusNoteIdRef: RefObject<number | undefined>;
  filterBarRef: RefObject<{ focus: () => void; reset: () => void } | null>;
  focusTableAnchor: () => void;
  moveCursorFocus: (
    offset: number,
    options: {
      onAfterFocus?: (noteId: number) => void;
      onBeforeFirst: () => void;
    },
  ) => void;
  orderedNotes: DomainTypes.Note[];
  pageCursor: (
    direction: number,
    options: { onAfterFocus?: (noteId: number) => void },
  ) => void;
  selectedIdsRef: RefObject<number[]>;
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
}: UseTableCommandsOptions) {
  const landFocusAfterDelete = function landFocusAfterDelete({
      rowNoteId,
      emptiesView,
    }: DeleteFocus) {
      if (rowNoteId != undefined) {
        deferredRowFocusNoteIdRef.current = rowNoteId;
      } else if (emptiesView) {
        deferredAnchorFocusRef.current = true;
      }
    },
    // The row a bar exit returns to: the live keyboard cursor when it still
    // Exists, otherwise the row selected most recently (the end of the
    // Selection array, which is also the checkbox the user touched last).
    bulkBarExitNoteId = function bulkBarExitNoteId() {
      if (
        activeNoteId != undefined &&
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
      after?: () => void,
    ) {
      if (
        noteId == undefined ||
        orderedNotes.every((note) => note.id !== noteId)
      ) {
        focusTableAnchor();
        return;
      }

      // A mounted row focuses its control at once; a virtualized one scrolls in
      // And lets the row ref callback finish the focus when it mounts.
      cursor.requestFocus(noteId, { after, selector });
    },
    focusRowCheckboxByNoteId = function focusRowCheckboxByNoteId(
      noteId: number | undefined,
    ) {
      focusRowControlByNoteId(noteId, 'input[type="checkbox"]');
    },
    focusRowActionsButtonByNoteId = function focusRowActionsButtonByNoteId(
      noteId: number | undefined,
    ) {
      focusRowControlByNoteId(noteId, 'button[aria-haspopup="menu"]');
    },
    moveRowFocus = function moveRowFocus(
      offset: number,
      onAfterFocus?: (noteId: number) => void,
    ) {
      return moveCursorFocus(offset, {
        onAfterFocus,
        onBeforeFirst: () => filterBarRef.current?.focus(),
      });
    },
    pageTable = function pageTable(
      direction: number,
      onAfterFocus?: (noteId: number) => void,
    ) {
      return pageCursor(direction, { onAfterFocus });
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
