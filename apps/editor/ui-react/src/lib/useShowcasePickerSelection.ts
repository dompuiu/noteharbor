import { useEffect, useMemo, useState } from "react";
import type { RefObject } from "react";
import type { Note } from "../types/domain";

interface UseShowcasePickerSelectionOptions {
  addedIds: Set<number>;
  singleSelect: boolean;
  visible: Note[];
  selectAllRef: RefObject<HTMLInputElement | null>;
}

// The picker's accumulated selection. It survives a filter change, while the
// header checkbox mirrors only the visible window.
export function useShowcasePickerSelection({
  addedIds,
  singleSelect,
  visible,
  selectAllRef,
}: UseShowcasePickerSelectionOptions) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(),
  );

  // The header's select-all checkbox mirrors the visible window, not the
  // accumulated selection: a filter change can leave picks from another view
  // selected while the rows on screen are all clear.
  const selectableVisible = useMemo<Note[]>(
    () => visible.filter((note) => !addedIds.has(note.id)),
    [addedIds, visible],
  );
  const allVisibleSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((note) => selectedIds.has(note.id));
  const someVisibleSelected = selectableVisible.some((note) =>
    selectedIds.has(note.id),
  );

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate =
        someVisibleSelected && !allVisibleSelected;
    }
  }, [allVisibleSelected, selectAllRef, someVisibleSelected]);

  function toggle(noteId: number): void {
    if (addedIds.has(noteId)) {
      return;
    }

    setSelectedIds((current) => {
      if (singleSelect) {
        return current.has(noteId) ? new Set() : new Set([noteId]);
      }

      const next = new Set(current);

      if (next.has(noteId)) {
        next.delete(noteId);
      } else {
        next.add(noteId);
      }

      return next;
    });
  }

  // Select all adds every currently filtered row that is not already in the
  // node; Deselect all removes the currently filtered rows from the selection.
  // Neither touches picks made under another filter, so the selection
  // accumulates across filter changes.
  function selectAll() {
    setSelectedIds((current) => {
      const next = new Set(current);

      visible.forEach((note) => {
        if (!addedIds.has(note.id)) {
          next.add(note.id);
        }
      });

      return next;
    });
  }

  function deselectAll() {
    setSelectedIds((current) => {
      const next = new Set(current);

      visible.forEach((note) => {
        next.delete(note.id);
      });

      return next;
    });
  }

  // The header checkbox is the picker's only bulk control: checked selects
  // every visible pickable note, unchecked (or indeterminate) clears them.
  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      deselectAll();
    } else {
      selectAll();
    }
  }

  return {
    selectedIds,
    setSelectedIds,
    selectableVisible,
    allVisibleSelected,
    toggle,
    toggleSelectAllVisible,
  };
}

