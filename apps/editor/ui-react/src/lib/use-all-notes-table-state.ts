import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";

interface SavedSort {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
}

// The All notes screen's saved structure: the visible columns and the sort a
// Plain visit opens with. The URL's sort overrides the saved one for a visit
// That carries it, but never overwrites it.
const { loadAllNotesTableState, saveAllNotesTableState } =
    allNotesColumnsModule,
  loadVisibleColumnKeys = function loadVisibleColumnKeys(): readonly string[] {
    return loadAllNotesTableState().visibleColumnKeys;
  },
  loadSavedSort = function loadSavedSort(): SavedSort {
    const tableState = loadAllNotesTableState();
    return {
      sortDirection: tableState.sortDirection,
      sortKey: tableState.sortKey,
    };
  },
  saveTableState = function saveTableState(
    savedSort: SavedSort,
    visibleColumnKeys: readonly string[],
  ): void {
    saveAllNotesTableState({
      sortDirection: savedSort.sortDirection,
      sortKey: savedSort.sortKey,
      visibleColumnKeys,
    });
  },
  useAllNotesTableState = function useAllNotesTableState(): {
    savedSort: SavedSort;
    setSavedSort: Dispatch<SetStateAction<SavedSort>>;
    setVisibleColumnKeys: Dispatch<SetStateAction<readonly string[]>>;
    visibleColumnKeys: readonly string[];
  } {
    const [visibleColumnKeys, setVisibleColumnKeys] = useState<
        readonly string[]
      >(loadVisibleColumnKeys),
      [savedSort, setSavedSort] = useState<SavedSort>(loadSavedSort);

    useEffect(() => {
      saveTableState(savedSort, visibleColumnKeys);
    }, [savedSort, visibleColumnKeys]);

    return { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys };
  };

export default useAllNotesTableState;
