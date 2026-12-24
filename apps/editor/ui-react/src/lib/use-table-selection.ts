import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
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

interface SelectionReferences {
  readonly previousHasSelectionReference: LockedReferenceObject<boolean>;
  readonly selectedIdsReference: LockedReferenceObject<readonly number[]>;
  readonly selectionTabArmedReference: LockedReferenceObject<boolean>;
  readonly userSelectionChangeReference: LockedReferenceObject<boolean>;
}

interface SelectionValuesState {
  readonly selectedIds: readonly number[];
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
}

interface SelectionScope {
  readonly references: SelectionReferences;
  readonly selectedIds: readonly number[];
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
}

interface SelectionDerivedValues {
  readonly allVisibleSelected: boolean;
  readonly selectedNotes: DomainTypes.Note[];
  readonly someVisibleSelected: boolean;
}

interface SelectionIdSet {
  readonly has: (value: number) => boolean;
}

type SelectionStateResult = Pick<
  UseTableSelectionResult,
  | "selectedIdSet"
  | "selectedIds"
  | "selectedIdsRef"
  | "selectionTabArmedRef"
  | "setSelectedIds"
>;

interface SelectionActions {
  readonly clearSelection: () => void;
  readonly toggleAllVisible: () => void;
  readonly toggleNote: (noteId: number) => void;
}

interface UseTableSelectionResult
  extends SelectionDerivedValues, SelectionActions {
  readonly selectedIdSet: Set<number>;
  readonly selectedIds: readonly number[];
  readonly selectedIdsRef: RefObject<readonly number[]>;
  readonly selectionTabArmedRef: RefObject<boolean>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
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
  useSelectionReferences =
    function useSelectionReferences(): SelectionReferences {
      const selectionTabArmedReference = useRef<boolean>(false),
        selectedIdsReference = useRef<readonly number[]>([]),
        userSelectionChangeReference = useRef<boolean>(false),
        previousHasSelectionReference = useRef<boolean>(false);

      return {
        previousHasSelectionReference,
        selectedIdsReference,
        selectionTabArmedReference,
        userSelectionChangeReference,
      };
    },
  useSelectionValues = function useSelectionValues(): SelectionValuesState {
    const [selectedIds, setSelectedIds] = useState<readonly number[]>([]);

    return { selectedIds, setSelectedIds };
  },
  updateSelectionArming = function updateSelectionArming(
    references: SelectionReferences,
    hasSelection: boolean,
  ): void {
    if (!hasSelection) {
      Reflect.set(references.selectionTabArmedReference, "current", false);
    } else if (
      references.userSelectionChangeReference.current ||
      !references.previousHasSelectionReference.current
    ) {
      Reflect.set(references.selectionTabArmedReference, "current", true);
    }
    Reflect.set(references.userSelectionChangeReference, "current", false);
    Reflect.set(
      references.previousHasSelectionReference,
      "current",
      hasSelection,
    );
  },
  useSelectionArmingEffect = function useSelectionArmingEffect(
    references: SelectionReferences,
    selectedIds: readonly number[],
  ): void {
    const armSelection = useEffectEvent(() => {
      Reflect.set(references.selectedIdsReference, "current", selectedIds);
      updateSelectionArming(references, selectedIds.length > 0);
    });

    useEffect(() => {
      armSelection();
    }, [selectedIds]);
  },
  toggleNoteSelection = function toggleNoteSelection(
    scope: SelectionScope,
    noteId: number,
  ): void {
    Reflect.set(scope.references.userSelectionChangeReference, "current", true);
    scope.setSelectedIds((current) => {
      if (current.includes(noteId)) {
        return current.filter((id) => id !== noteId);
      }
      return [...current, noteId];
    });
  },
  addVisibleNotesToSelection = function addVisibleNotesToSelection(
    scope: SelectionScope,
    orderedNotes: readonly DomainTypes.Note[],
  ): void {
    scope.setSelectedIds((current) => {
      const nextIds = new Set(current);
      for (const note of orderedNotes) {
        nextIds.add(note.id);
      }
      return [...nextIds];
    });
  },
  toggleAllVisibleSelection = function toggleAllVisibleSelection(
    scope: SelectionScope,
    isAllVisibleSelected: boolean,
    orderedNotes: readonly DomainTypes.Note[],
  ): void {
    Reflect.set(scope.references.userSelectionChangeReference, "current", true);
    if (isAllVisibleSelected) {
      const visibleIds = new Set(orderedNotes.map((note) => note.id));
      scope.setSelectedIds((current) =>
        current.filter((id) => !visibleIds.has(id)),
      );
      return;
    }
    addVisibleNotesToSelection(scope, orderedNotes);
  },
  createSelectionDerivedValues = function createSelectionDerivedValues(
    options: UseTableSelectionOptions,
    selectedIdSet: SelectionIdSet,
  ): SelectionDerivedValues {
    // The bulk Tag panel counts and writes against the whole selection, not only
    // The rows a filter or sort currently shows: a selection made before
    // Filtering must still be honoured.
    const selectedNotes = options.notes.filter((note) =>
        selectedIdSet.has(note.id),
      ),
      allVisibleSelected =
        options.orderedNotes.length > 0 &&
        options.orderedNotes.every((note) => selectedIdSet.has(note.id)),
      someVisibleSelected = options.orderedNotes.some((note) =>
        selectedIdSet.has(note.id),
      );

    return { allVisibleSelected, selectedNotes, someVisibleSelected };
  },
  createSelectionActions = function createSelectionActions(
    scope: SelectionScope,
    isAllVisibleSelected: boolean,
    orderedNotes: readonly DomainTypes.Note[],
  ): SelectionActions {
    return {
      clearSelection: (): void => {
        scope.setSelectedIds([]);
      },
      toggleAllVisible: (): void => {
        toggleAllVisibleSelection(scope, isAllVisibleSelected, orderedNotes);
      },
      toggleNote: (noteId): void => {
        toggleNoteSelection(scope, noteId);
      },
    };
  },
  createSelectionStateResult = function createSelectionStateResult(
    scope: SelectionScope,
    selectedIdSet: Readonly<Set<number>>,
  ): SelectionStateResult {
    return {
      selectedIdSet,
      selectedIds: scope.selectedIds,
      selectedIdsRef: scope.references.selectedIdsReference,
      selectionTabArmedRef: scope.references.selectionTabArmedReference,
      setSelectedIds: scope.setSelectedIds,
    };
  },
  createSelectionResult = function createSelectionResult(
    options: UseTableSelectionOptions,
    scope: SelectionScope,
  ): UseTableSelectionResult {
    const selectedIdSet = new Set(scope.selectedIds),
      derived = createSelectionDerivedValues(options, selectedIdSet),
      actions = createSelectionActions(
        scope,
        derived.allVisibleSelected,
        options.orderedNotes,
      );

    return {
      ...actions,
      ...derived,
      ...createSelectionStateResult(scope, selectedIdSet),
    };
  },
  useTableSelection = function useTableSelection(
    options: UseTableSelectionOptions,
  ): UseTableSelectionResult {
    const references = useSelectionReferences(),
      values = useSelectionValues(),
      scope: SelectionScope = {
        references,
        selectedIds: values.selectedIds,
        setSelectedIds: values.setSelectedIds,
      };

    useSelectionArmingEffect(references, values.selectedIds);
    usePrunedSelectedIds(options.notes, values.setSelectedIds);
    return createSelectionResult(options, scope);
  };

export default useTableSelection;
