/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- The use-showcase-picker-selection module keeps the ported React structure and co-located handlers. */
import { type Setter, createEffect, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";

interface UseShowcasePickerSelectionOptions {
  readonly addedIds: Readonly<Set<number>>;
  readonly singleSelect: boolean;
  readonly visible: readonly DomainTypes.Note[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
}

interface SelectionVisibility {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly someVisibleSelected: boolean;
}

interface ShowcasePickerSelectionResult extends SelectionVisibility {
  readonly selectedIds: Readonly<Set<number>>;
  readonly setSelectedIds: Setter<Set<number>>;
  readonly toggle: (noteIdSolid: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

const resolveNextSelectionSolid = function resolveNextSelectionSolid(
    currentSolid: Readonly<Set<number>>,
    noteIdSolid: number,
    isSingleSelectSolid: boolean,
  ): Set<number> {
    if (isSingleSelectSolid) {
      if (currentSolid.has(noteIdSolid)) {
        return new Set<number>();
      }
      return new Set<number>([noteIdSolid]);
    }
    const nextSolid = new Set(currentSolid);
    if (nextSolid.has(noteIdSolid)) {
      nextSolid.delete(noteIdSolid);
    } else {
      nextSolid.add(noteIdSolid);
    }
    return nextSolid;
  },
  addVisibleSelectionSolid = function addVisibleSelectionSolid(
    currentSolid: Readonly<Set<number>>,
    visibleSolid: readonly DomainTypes.Note[],
    addedIdsSolid: Readonly<Set<number>>,
  ): Set<number> {
    const nextSolid = new Set(currentSolid);
    for (const noteSolid of visibleSolid) {
      if (!addedIdsSolid.has(noteSolid.id)) {
        nextSolid.add(noteSolid.id);
      }
    }
    return nextSolid;
  },
  removeVisibleSelectionSolid = function removeVisibleSelectionSolid(
    currentSolid: Readonly<Set<number>>,
    visibleSolid: readonly DomainTypes.Note[],
  ): Set<number> {
    const nextSolid = new Set(currentSolid);
    for (const noteSolid of visibleSolid) {
      nextSolid.delete(noteSolid.id);
    }
    return nextSolid;
  },
  // The picker's accumulated selection. It survives a filter change, while the
  // Header checkbox mirrors only the visible window.
  useShowcasePickerSelectionSolid = function useShowcasePickerSelectionSolid(
    optionsSolid: UseShowcasePickerSelectionOptions,
  ): ShowcasePickerSelectionResult {
    const [selectedIdsSignal, setSelectedIds] = createSignal<Set<number>>(
        new Set<number>(),
      ),
      selectableVisibleSolid = createMemo<readonly DomainTypes.Note[]>(() =>
        optionsSolid.visible.filter(
          (noteSolid) => !optionsSolid.addedIds.has(noteSolid.id),
        ),
      ),
      allVisibleSelectedSolid = createMemo<boolean>(() => {
        const selectableSolid = selectableVisibleSolid(),
          selectedSolid = selectedIdsSignal();
        return (
          selectableSolid.length > 0 &&
          selectableSolid.every((noteSolid) => selectedSolid.has(noteSolid.id))
        );
      }),
      someVisibleSelectedSolid = createMemo<boolean>(() => {
        const selectedSolid = selectedIdsSignal();
        return selectableVisibleSolid().some((noteSolid) =>
          selectedSolid.has(noteSolid.id),
        );
      }),
      toggleSolid = function toggleSolid(noteIdSolid: number): void {
        if (optionsSolid.addedIds.has(noteIdSolid)) {
          return;
        }
        const isSingleSelectSolid = optionsSolid.singleSelect;
        setSelectedIds((currentSolid) =>
          resolveNextSelectionSolid(
            currentSolid,
            noteIdSolid,
            isSingleSelectSolid,
          ),
        );
      },
      // Select all adds every currently filtered row that is not already in the
      // Node; Deselect all removes the currently filtered rows from the selection.
      // Neither touches picks made under another filter, so the selection
      // Accumulates across filter changes.
      toggleSelectAllVisibleSolid =
        function toggleSelectAllVisibleSolid(): void {
          if (allVisibleSelectedSolid()) {
            const visibleSolid = optionsSolid.visible;
            setSelectedIds((currentSolid) =>
              removeVisibleSelectionSolid(currentSolid, visibleSolid),
            );
            return;
          }
          const visibleSolid = optionsSolid.visible,
            addedIdsSolid = optionsSolid.addedIds;
          setSelectedIds((currentSolid) =>
            addVisibleSelectionSolid(currentSolid, visibleSolid, addedIdsSolid),
          );
        };

    createEffect(
      () => {
        const shouldBeIndeterminateSolid =
          someVisibleSelectedSolid() && !allVisibleSelectedSolid();
        return {
          referenceSolid: optionsSolid.selectAllRef,
          shouldBeIndeterminateSolid,
        };
      },
      (stateSolid) => {
        const inputSolid = stateSolid.referenceSolid.current;
        if (inputSolid) {
          Reflect.set(
            inputSolid,
            "indeterminate",
            stateSolid.shouldBeIndeterminateSolid,
          );
        }
      },
    );

    return {
      get allVisibleSelected(): boolean {
        return allVisibleSelectedSolid();
      },
      get selectableVisible(): readonly DomainTypes.Note[] {
        return selectableVisibleSolid();
      },
      get selectedIds(): Readonly<Set<number>> {
        return selectedIdsSignal();
      },
      setSelectedIds,
      get someVisibleSelected(): boolean {
        return someVisibleSelectedSolid();
      },
      toggle: toggleSolid,
      toggleSelectAllVisible: toggleSelectAllVisibleSolid,
    };
  };

export default useShowcasePickerSelectionSolid;
