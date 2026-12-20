import { useEffect, useState } from "react";
import {
  loadAllNotesTableState,
  saveAllNotesTableState,
} from "./allNotesColumns";
import type { SortDirection } from "../types/domain";

interface SavedSort {
  sortKey: string | null;
  sortDirection: SortDirection;
}

// The All notes screen's saved structure: the visible columns and the sort a
// plain visit opens with. The URL's sort overrides the saved one for a visit
// that carries it, but never overwrites it.
export function useAllNotesTableState() {
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<string[]>(
      () => loadAllNotesTableState().visibleColumnKeys,
    ),
    [savedSort, setSavedSort] = useState<SavedSort>(() => {
      const tableState = loadAllNotesTableState();
      return {
        sortKey: tableState.sortKey,
        sortDirection: tableState.sortDirection,
      };
    });

  useEffect(() => {
    saveAllNotesTableState({
      sortKey: savedSort.sortKey,
      sortDirection: savedSort.sortDirection,
      visibleColumnKeys,
    });
  }, [savedSort, visibleColumnKeys]);

  return { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys };
}
