"use no memo";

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

interface SelectedIdsState {
  readonly selectedIds: Readonly<Set<number>>;
  readonly setSelectedIds: Dispatch<SetStateAction<Readonly<Set<number>>>>;
}

interface SelectionVisibility {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly someVisibleSelected: boolean;
}

interface PickerSelectionHandlerContext {
  readonly addedIds: Readonly<Set<number>>;
  readonly allVisibleSelected: boolean;
  readonly selectedState: SelectedIdsState;
  readonly singleSelect: boolean;
  readonly visible: readonly DomainTypes.Note[];
}

interface PickerSelectionActions {
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

interface ShowcasePickerSelectionResult extends SelectionVisibility {
  readonly selectedIds: Readonly<Set<number>>;
  readonly setSelectedIds: Dispatch<SetStateAction<Readonly<Set<number>>>>;
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

// The picker's accumulated selection. It survives a filter change, while the
// Header checkbox mirrors only the visible window.
const useSelectedIdsState = function useSelectedIdsState(): SelectedIdsState {
    const [selectedIds, setSelectedIds] = useState<Readonly<Set<number>>>(
      () => new Set(),
    );
    return { selectedIds, setSelectedIds };
  },
  deriveSelectionVisibility = function deriveSelectionVisibility(
    selectableVisible: readonly DomainTypes.Note[],
    selectedIds: Readonly<Set<number>>,
  ): SelectionVisibility {
    return {
      allVisibleSelected:
        selectableVisible.length > 0 &&
        selectableVisible.every((note) => selectedIds.has(note.id)),
      selectableVisible,
      someVisibleSelected: selectableVisible.some((note) =>
        selectedIds.has(note.id),
      ),
    };
  },
  // The header's select-all checkbox mirrors the visible window, not the
  // Accumulated selection: a filter change can leave picks from another view
  // Selected while the rows on screen are all clear.
  useSelectionVisibility = function useSelectionVisibility(
    visible: readonly DomainTypes.Note[],
    addedIds: Readonly<Set<number>>,
    selectedIds: Readonly<Set<number>>,
  ): SelectionVisibility {
    const selectableVisible = useMemo<readonly DomainTypes.Note[]>(
      () => visible.filter((note) => !addedIds.has(note.id)),
      [addedIds, visible],
    );
    return deriveSelectionVisibility(selectableVisible, selectedIds);
  },
  useSelectAllIndeterminate = function useSelectAllIndeterminate(
    selectAllReference: LockedReferenceObject<LockedHTMLInputElement | null>,
    shouldBeIndeterminate: boolean,
  ): void {
    useEffect(() => {
      if (selectAllReference.current) {
        Reflect.set(
          selectAllReference.current,
          "indeterminate",
          shouldBeIndeterminate,
        );
      }
    }, [selectAllReference, shouldBeIndeterminate]);
  },
  nextSelectionAfterToggle = function nextSelectionAfterToggle(
    current: Readonly<Set<number>>,
    noteId: number,
    isSingleSelect: boolean,
  ): Readonly<Set<number>> {
    if (isSingleSelect) {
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
  },
  createToggleHandler = function createToggleHandler(
    context: PickerSelectionHandlerContext,
  ): (noteId: number) => void {
    return function toggle(noteId: number): void {
      if (context.addedIds.has(noteId)) {
        return;
      }
      context.selectedState.setSelectedIds((current) =>
        nextSelectionAfterToggle(current, noteId, context.singleSelect),
      );
    };
  },
  addVisibleToSelection = function addVisibleToSelection(
    current: Readonly<Set<number>>,
    visible: readonly DomainTypes.Note[],
    addedIds: Readonly<Set<number>>,
  ): Readonly<Set<number>> {
    const next = new Set(current);
    for (const note of visible) {
      if (!addedIds.has(note.id)) {
        next.add(note.id);
      }
    }
    return next;
  },
  removeVisibleFromSelection = function removeVisibleFromSelection(
    current: Readonly<Set<number>>,
    visible: readonly DomainTypes.Note[],
  ): Readonly<Set<number>> {
    const next = new Set(current);
    for (const note of visible) {
      next.delete(note.id);
    }
    return next;
  },
  // Select all adds every currently filtered row that is not already in the
  // Node; Deselect all removes the currently filtered rows from the selection.
  // Neither touches picks made under another filter, so the selection
  // Accumulates across filter changes.
  createToggleSelectAllHandler = function createToggleSelectAllHandler(
    context: PickerSelectionHandlerContext,
  ): () => void {
    return function toggleSelectAllVisible(): void {
      if (context.allVisibleSelected) {
        context.selectedState.setSelectedIds((current) =>
          removeVisibleFromSelection(current, context.visible),
        );
        return;
      }
      context.selectedState.setSelectedIds((current) =>
        addVisibleToSelection(current, context.visible, context.addedIds),
      );
    };
  },
  createPickerSelectionActions = function createPickerSelectionActions(
    options: UseShowcasePickerSelectionOptions,
    selectedState: SelectedIdsState,
    visibility: SelectionVisibility,
  ): PickerSelectionActions {
    const context: PickerSelectionHandlerContext = {
      addedIds: options.addedIds,
      allVisibleSelected: visibility.allVisibleSelected,
      selectedState,
      singleSelect: options.singleSelect,
      visible: options.visible,
    };
    return {
      toggle: createToggleHandler(context),
      toggleSelectAllVisible: createToggleSelectAllHandler(context),
    };
  },
  buildPickerSelectionResult = function buildPickerSelectionResult(
    options: UseShowcasePickerSelectionOptions,
    selectedState: SelectedIdsState,
    visibility: SelectionVisibility,
  ): ShowcasePickerSelectionResult {
    const actions = createPickerSelectionActions(
      options,
      selectedState,
      visibility,
    );
    return {
      allVisibleSelected: visibility.allVisibleSelected,
      selectableVisible: visibility.selectableVisible,
      selectedIds: selectedState.selectedIds,
      setSelectedIds: selectedState.setSelectedIds,
      someVisibleSelected: visibility.someVisibleSelected,
      toggle: actions.toggle,
      toggleSelectAllVisible: actions.toggleSelectAllVisible,
    };
  },
  useShowcasePickerSelection = function useShowcasePickerSelection(
    options: UseShowcasePickerSelectionOptions,
  ): ShowcasePickerSelectionResult {
    const selectedState = useSelectedIdsState(),
      visibility = useSelectionVisibility(
        options.visible,
        options.addedIds,
        selectedState.selectedIds,
      );
    useSelectAllIndeterminate(
      options.selectAllRef,
      visibility.someVisibleSelected && !visibility.allVisibleSelected,
    );
    return buildPickerSelectionResult(options, selectedState, visibility);
  };

export default useShowcasePickerSelection;
