/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Selection controller owns memory-only ids, refs, and derived visibility flags. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import type DomainTypes from "../types/domain";
import tableSurfaceHelpers from "./table-surface-helpers";

interface UseTableSelectionOptions {
  readonly notes: Accessor<readonly DomainTypes.Note[]>;
  readonly orderedNotes: Accessor<readonly DomainTypes.Note[]>;
}

interface UseTableSelectionResult {
  readonly allVisibleSelected: Accessor<boolean>;
  readonly clearSelection: () => void;
  readonly selectedIdSet: Accessor<Readonly<Set<number>>>;
  readonly selectedIds: Accessor<readonly number[]>;
  readonly selectedIdsRef: LockedReferenceObject<readonly number[]>;
  readonly selectedNotes: Accessor<readonly DomainTypes.Note[]>;
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly setSelectedIds: (
    updater:
      | readonly number[]
      | ((current: readonly number[]) => readonly number[]),
  ) => void;
  readonly someVisibleSelected: Accessor<boolean>;
  readonly toggleAllVisible: () => void;
  readonly toggleNote: (noteId: number) => void;
}

const useTableSelection = function useTableSelection(
  options: Readonly<UseTableSelectionOptions>,
): UseTableSelectionResult {
  const [selectedIdsSignal, setSelectedIdsSignal] = createSignal<
      readonly number[]
    >([]),
    selectedIdsReference: LockedReferenceObject<readonly number[]> = {
      current: [],
    },
    selectionTabArmedReference: LockedReferenceObject<boolean> = {
      current: false,
    },
    userSelectionChangeReference = { current: false },
    previousHasSelectionReference = { current: false },
    allNoteIdSet = createMemo(
      () => new Set(options.notes().map((note) => note.id)),
    ),
    selectedIdSet = createMemo(() => new Set(selectedIdsSignal())),
    selectedIds = (): readonly number[] => selectedIdsSignal(),
    setSelectedIds = function setSelectedIds(
      updater:
        | readonly number[]
        | ((current: readonly number[]) => readonly number[]),
    ): void {
      if (typeof updater === "function") {
        setSelectedIdsSignal((current) => updater(current));
        return;
      }
      setSelectedIdsSignal(updater);
    },
    selectedNotes = createMemo(() =>
      options.notes().filter((note) => selectedIdSet().has(note.id)),
    ),
    visibleNoteIdSet = createMemo(
      () => new Set(options.orderedNotes().map((note) => note.id)),
    ),
    allVisibleSelected = createMemo(() => {
      const visible = options.orderedNotes();
      return tableSurfaceHelpers.areAllRowsSelected(visible, selectedIdSet());
    }),
    someVisibleSelected = createMemo(() => {
      // Read the visible index up front so it builds during mount, not on the first click.
      const visible = visibleNoteIdSet(),
        selected = selectedIdSet();
      for (const noteId of selected) {
        if (visible.has(noteId)) {
          return true;
        }
      }
      return false;
    });

  createEffect(
    () => selectedIdsSignal(),
    (ids) => {
      selectedIdsReference.current = ids;
      const hasSelection = ids.length > 0;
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
    },
  );

  createEffect(
    () => ({ current: selectedIdsSignal(), noteIds: allNoteIdSet() }),
    ({ current, noteIds }) => {
      if (current.every((id) => noteIds.has(id))) {
        return;
      }
      setSelectedIdsSignal(current.filter((id) => noteIds.has(id)));
    },
  );

  return {
    allVisibleSelected,
    clearSelection: (): void => {
      setSelectedIdsSignal([]);
    },
    selectedIdSet,
    selectedIds,
    selectedIdsRef: selectedIdsReference,
    selectedNotes,
    selectionTabArmedRef: selectionTabArmedReference,
    setSelectedIds,
    someVisibleSelected,
    toggleAllVisible: (): void => {
      userSelectionChangeReference.current = true;
      if (allVisibleSelected()) {
        const visibleIds = visibleNoteIdSet();
        setSelectedIdsSignal((current) =>
          current.filter((id) => !visibleIds.has(id)),
        );
        return;
      }
      const visible = options.orderedNotes();
      setSelectedIdsSignal((current) => {
        const nextIds = new Set(current);
        for (const note of visible) {
          nextIds.add(note.id);
        }
        return [...nextIds];
      });
    },
    toggleNote: (noteId): void => {
      userSelectionChangeReference.current = true;
      setSelectedIdsSignal((current) => {
        if (current.includes(noteId)) {
          return current.filter((id) => id !== noteId);
        }
        return [...current, noteId];
      });
    },
  };
};

export default useTableSelection;
