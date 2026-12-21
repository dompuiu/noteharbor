import { useEffect, useState } from "react";
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";

interface SavedSort {
  sortKey: string | undefined;
  sortDirection: DomainTypes.SortDirection;
}

// The All notes screen's saved structure: the visible columns and the sort a
// Plain visit opens with. The URL's sort overrides the saved one for a visit
// That carries it, but never overwrites it.
const { loadAllNotesTableState, saveAllNotesTableState } =
    allNotesColumnsModule,
  useAllNotesTableState = function useAllNotesTableState() {
    const [visibleColumnKeys, setVisibleColumnKeys] = useState<string[]>(
        () => loadAllNotesTableState().visibleColumnKeys,
      ),
      [savedSort, setSavedSort] = useState<SavedSort>(() => {
        const tableState = loadAllNotesTableState();
        return {
          sortDirection: tableState.sortDirection,
          sortKey: tableState.sortKey,
        };
      });

    useEffect(() => {
      saveAllNotesTableState({
        sortDirection: savedSort.sortDirection,
        sortKey: savedSort.sortKey,
        visibleColumnKeys,
      });
    }, [savedSort, visibleColumnKeys]);

    return { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys };
  };

export default useAllNotesTableState;
