import type { Dispatch, RefObject, SetStateAction } from "react";
import { addTagCondition } from "./noteView";
import type { ConditionsUpdater } from "../components/NotesTableView";
import type { FilterCondition, Note } from "../types/domain";

interface DeleteFocus {
  rowNoteId: number | null;
  emptiesView: boolean;
}

interface FocusCursor {
  requestFocus: (
    noteId: number,
    options: { after?: () => void; selector: string },
  ) => void;
}

interface UseTableCommandsOptions {
  activeNoteId: number | null;
  cursor: FocusCursor;
  deferredAnchorFocusRef: RefObject<boolean>;
  deferredRowFocusNoteIdRef: RefObject<number | null>;
  filterBarRef: RefObject<{ focus: () => void; reset: () => void } | null>;
  focusTableAnchor: () => void;
  moveCursorFocus: (
    offset: number,
    options: {
      onAfterFocus?: (noteId: number) => void;
      onBeforeFirst: () => void;
    },
  ) => void;
  orderedNotes: Note[];
  pageCursor: (
    direction: number,
    options: { onAfterFocus?: (noteId: number) => void },
  ) => void;
  resetColumnScroll: () => void;
  resetSort: () => void;
  selectedIdsRef: RefObject<number[]>;
  setConditions: Dispatch<SetStateAction<FilterCondition[]>>;
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
}

// The filter, focus and paging commands the screen's chrome calls. Each one
// keeps its existing contract: Reset view leaves the column choice alone, a
// delete asks the next list to land the cursor, and a bar exit falls back to
// the selection when no row cursor is painted.
export function useTableCommands({
  activeNoteId,
  cursor,
  deferredAnchorFocusRef,
  deferredRowFocusNoteIdRef,
  filterBarRef,
  focusTableAnchor,
  moveCursorFocus,
  orderedNotes,
  pageCursor,
  resetColumnScroll,
  resetSort,
  selectedIdsRef,
  setConditions,
  setSelectedIds,
}: UseTableCommandsOptions) {
  function handleConditionsChange(next: ConditionsUpdater) {
    setConditions(next);
  }

  function clearFiltersAndResetDraft() {
    setConditions([]);
    filterBarRef.current?.reset();
  }

  function resetTableState() {
    clearFiltersAndResetDraft();
    resetSort();
    setSelectedIds([]);
  }

  function clearAllFilters() {
    setConditions([]);
  }

  function applyTagFilter(
    tagName: string,
    { replace = false }: { replace?: boolean } = {},
  ) {
    setConditions((current) =>
      addTagCondition(current, tagName, { replace }),
    );

    resetColumnScroll();
  }

  function landFocusAfterDelete({ rowNoteId, emptiesView }: DeleteFocus) {
    if (rowNoteId != null) {
      deferredRowFocusNoteIdRef.current = rowNoteId;
    } else if (emptiesView) {
      deferredAnchorFocusRef.current = true;
    }
  }

  // The row a bar exit returns to: the live keyboard cursor when it still
  // exists, otherwise the row selected most recently (the end of the
  // selection array, which is also the checkbox the user touched last).
  function bulkBarExitNoteId() {
    if (
      activeNoteId != null &&
      orderedNotes.some((note) => note.id === activeNoteId)
    ) {
      return activeNoteId;
    }

    const ids = selectedIdsRef.current;
    return ids.length ? ids[ids.length - 1] : null;
  }

  function focusRowControlByNoteId(
    noteId: number | null,
    selector: string,
    after?: () => void,
  ) {
    if (noteId == null || !orderedNotes.some((note) => note.id === noteId)) {
      focusTableAnchor();
      return;
    }

    // A mounted row focuses its control at once; a virtualized one scrolls in
    // and lets the row ref callback finish the focus when it mounts.
    cursor.requestFocus(noteId, { after, selector });
  }

  function focusRowCheckboxByNoteId(noteId: number | null) {
    focusRowControlByNoteId(noteId, 'input[type="checkbox"]');
  }

  function focusRowActionsButtonByNoteId(noteId: number | null) {
    focusRowControlByNoteId(noteId, 'button[aria-haspopup="menu"]');
  }

  function moveRowFocus(
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) {
    return moveCursorFocus(offset, {
      onAfterFocus,
      onBeforeFirst: () => filterBarRef.current?.focus(),
    });
  }

  function pageTable(
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) {
    return pageCursor(direction, { onAfterFocus });
  }

  return {
    applyTagFilter,
    bulkBarExitNoteId,
    clearAllFilters,
    clearFiltersAndResetDraft,
    focusRowActionsButtonByNoteId,
    focusRowCheckboxByNoteId,
    handleConditionsChange,
    landFocusAfterDelete,
    moveRowFocus,
    pageTable,
    resetTableState,
  };
}
