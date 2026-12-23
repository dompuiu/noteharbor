import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";

// Selection is deliberately memory-only: restoring a stale bulk-delete queue
// After a reload is worse than starting clean, and it leaves a bar on screen
// With no row cursor to return to. The hook owns the set, the refs the window
// Handler reads, and the derived lists every bulk surface shares.

interface UseTableSelectionOptions {
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
}

const pruneSelectedIds = function pruneSelectedIds(
    current: readonly number[],
    notes: readonly DomainTypes.Note[],
  ): readonly number[] {
    const next = current.filter((id) => notes.some((note) => note.id === id));

    // Keep the same array when nothing was pruned: a refetch must not look
    // Like a user selection change (and must not re-render the table).
    if (next.length === current.length) {
      return current;
    }
    return next;
  },
  usePrunedSelectedIds = function usePrunedSelectedIds(
    notes: readonly DomainTypes.Note[],
    setSelectedIds: Dispatch<SetStateAction<readonly number[]>>,
  ): void {
    const [previousNotes, setPreviousNotes] = useState(notes);
    if (previousNotes === notes) {
      return;
    }

    setPreviousNotes(notes);
    setSelectedIds((current) => pruneSelectedIds(current, notes));
  },
  useTableSelection = function useTableSelection({
    notes,
    orderedNotes,
  }: UseTableSelectionOptions): {
    allVisibleSelected: boolean;
    clearSelection: () => void;
    selectedIdSet: Set<number>;
    selectedIds: readonly number[];
    selectedIdsRef: RefObject<readonly number[]>;
    selectedNotes: DomainTypes.Note[];
    selectionTabArmedRef: RefObject<boolean>;
    setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
    someVisibleSelected: boolean;
    toggleAllVisible: () => void;
    toggleNote: (noteId: number) => void;
  } {
    // The bar's own buttons come before the rows in the intended tab cycle once
    // A selection exists. The ref tracks whether the next Tab should honour
    // That, and the live selection size so the window-level handler can read it
    // Without re-subscribing on every toggle.
    const selectionTabArmedReference = useRef<boolean>(false),
      selectedIdsReference = useRef<readonly number[]>([]),
      userSelectionChangeReference = useRef<boolean>(false),
      previousHasSelectionReference = useRef<boolean>(false),
      [selectedIds, setSelectedIds] = useState<readonly number[]>([]);

    useEffect(() => {
      // Arming is deliberately tied to user actions: the bar appearing and a
      // Checkbox/select-all toggle. A background refresh that prunes deleted
      // Rows must not make an unrelated Tab jump backwards to the bar.
      selectedIdsReference.current = selectedIds;
      const hasSelection = selectedIds.length > 0;

      if (!hasSelection) {
        selectionTabArmedReference.current = false;
      } else if (
        userSelectionChangeReference.current ||
        !previousHasSelectionReference.current
      ) {
        selectionTabArmedReference.current = true;
      }

      userSelectionChangeReference.current = false;
      previousHasSelectionReference.current = hasSelection;
    }, [selectedIds]);

    usePrunedSelectedIds(notes, setSelectedIds);

    {
      const selectedIdSet = new Set(selectedIds);
      // The bulk Tag panel counts and writes against the whole selection, not only
      // The rows a filter or sort currently shows: a selection made before
      // Filtering must still be honoured.
      {
        const selectedNotes = notes.filter((note) =>
            selectedIdSet.has(note.id),
          ),
          allVisibleSelected =
            orderedNotes.length > 0 &&
            orderedNotes.every((note) => selectedIdSet.has(note.id)),
          someVisibleSelected = orderedNotes.some((note) =>
            selectedIdSet.has(note.id),
          ),
          toggleNote = function toggleNote(noteId: number): void {
            userSelectionChangeReference.current = true;
            setSelectedIds((current) => {
              if (current.includes(noteId)) {
                return current.filter((id) => id !== noteId);
              }
              return [...current, noteId];
            });
          },
          toggleAllVisible = function toggleAllVisible(): void {
            userSelectionChangeReference.current = true;

            if (allVisibleSelected) {
              const visibleIds = new Set(orderedNotes.map((note) => note.id));
              setSelectedIds((current) =>
                current.filter((id) => !visibleIds.has(id)),
              );
              return;
            }

            setSelectedIds((current) => {
              const nextIds = new Set(current);
              for (const note of orderedNotes) {
                nextIds.add(note.id);
              }
              return [...nextIds];
            });
          },
          clearSelection = function clearSelection(): void {
            setSelectedIds([]);
          };

        return {
          allVisibleSelected,
          clearSelection,
          selectedIdSet,
          selectedIds,
          selectedIdsRef: selectedIdsReference,
          selectedNotes,
          selectionTabArmedRef: selectionTabArmedReference,
          setSelectedIds,
          someVisibleSelected,
          toggleAllVisible,
          toggleNote,
        };
      }
    }
  };

export default useTableSelection;
