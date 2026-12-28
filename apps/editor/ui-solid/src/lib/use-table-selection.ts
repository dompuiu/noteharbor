/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Selection controller owns memory-only ids, refs, and derived visibility flags. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import type DomainTypes from "../types/domain";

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
    allVisibleSelected = createMemo(() => {
      const visible = options.orderedNotes();
      return (
        visible.length > 0 &&
        visible.every((note) => selectedIdSet().has(note.id))
      );
    }),
    someVisibleSelected = createMemo(() =>
      options.orderedNotes().some((note) => selectedIdSet().has(note.id)),
    );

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
    () => {
      const notes = options.notes(),
        current = selectedIdsSignal();
      return { current, notes };
    },
    ({ current, notes }) => {
      const next = current.filter((id) => notes.some((note) => note.id === id));
      if (next.length !== current.length) {
        setSelectedIdsSignal(next);
      }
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
      const visible = options.orderedNotes();
      if (allVisibleSelected()) {
        const visibleIds = new Set(visible.map((note) => note.id));
        setSelectedIdsSignal((current) =>
          current.filter((id) => !visibleIds.has(id)),
        );
        return;
      }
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
