import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useState,
} from "react";
import type DomainTypes from "../types/domain";

interface UseShowcasePickerSelectionOptions {
  readonly addedIds: Readonly<Set<number>>;
  readonly singleSelect: boolean;
  readonly visible: readonly DomainTypes.Note[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
}

// The picker's accumulated selection. It survives a filter change, while the
// Header checkbox mirrors only the visible window.
const useShowcasePickerSelection = function useShowcasePickerSelection({
  addedIds,
  singleSelect,
  visible,
  selectAllRef,
}: UseShowcasePickerSelectionOptions): {
  allVisibleSelected: boolean;
  selectableVisible: DomainTypes.Note[];
  selectedIds: Set<number>;
  setSelectedIds: Dispatch<SetStateAction<Set<number>>>;
  toggle: (noteId: number) => void;
  toggleSelectAllVisible: () => void;
} {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set()),
    // The header's select-all checkbox mirrors the visible window, not the
    // Accumulated selection: a filter change can leave picks from another view
    // Selected while the rows on screen are all clear.
    selectableVisible = useMemo<DomainTypes.Note[]>(
      () => visible.filter((note) => !addedIds.has(note.id)),
      [addedIds, visible],
    ),
    allVisibleSelected =
      selectableVisible.length > 0 &&
      selectableVisible.every((note) => selectedIds.has(note.id)),
    someVisibleSelected = selectableVisible.some((note) =>
      selectedIds.has(note.id),
    );

  useEffect(() => {
    if (selectAllRef.current) {
      Reflect.set(
        selectAllRef.current,
        "indeterminate",
        someVisibleSelected && !allVisibleSelected,
      );
    }
  }, [allVisibleSelected, selectAllRef, someVisibleSelected]);

  {
    const toggle = function toggle(noteId: number): void {
        if (addedIds.has(noteId)) {
          return;
        }

        setSelectedIds((current: Readonly<Set<number>>) => {
          if (singleSelect) {
            if (current.has(noteId)) {
              return new Set();
            }
            return new Set([noteId]);
          }

          const next = new Set(current);

          if (next.has(noteId)) {
            next.delete(noteId);
          } else {
            next.add(noteId);
          }

          return next;
        });
      },
      // Select all adds every currently filtered row that is not already in the
      // Node; Deselect all removes the currently filtered rows from the selection.
      // Neither touches picks made under another filter, so the selection
      // Accumulates across filter changes.
      selectAll = function selectAll(): void {
        setSelectedIds((current: Readonly<Set<number>>) => {
          const next = new Set(current);

          for (const note of visible) {
            if (!addedIds.has(note.id)) {
              next.add(note.id);
            }
          }

          return next;
        });
      },
      deselectAll = function deselectAll(): void {
        setSelectedIds((current: Readonly<Set<number>>) => {
          const next = new Set(current);

          for (const note of visible) {
            next.delete(note.id);
          }

          return next;
        });
      },
      // The header checkbox is the picker's only bulk control: checked selects
      // Every visible pickable note, unchecked (or indeterminate) clears them.
      toggleSelectAllVisible = function toggleSelectAllVisible(): void {
        if (allVisibleSelected) {
          deselectAll();
        } else {
          selectAll();
        }
      };

    return {
      allVisibleSelected,
      selectableVisible,
      selectedIds,
      setSelectedIds,
      toggle,
      toggleSelectAllVisible,
    };
  }
};

export default useShowcasePickerSelection;
