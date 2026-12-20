import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  clearLegacyTableState,
  defaultTableState,
  keepsADataColumn,
  loadTableState,
  pruneTableStates,
  saveTableState,
} from "./notesTableState";
import {
  defaultSortKey,
  getTableColumn,
  hideableColumnKeys,
  tableColumns,
  validSortKeys,
} from "./tableColumns";
import type { TableRoute } from "./tableRoute";
import type {
  Collection,
  FilterCondition,
  SortDirection,
} from "../types/domain";

export interface TableView {
  sortKey: string | undefined;
  sortDirection: SortDirection;
  visibleColumnKeys: string[];
}

interface UseTableViewStateOptions {
  collectionId: number | undefined;
  collections: Collection[];
  collectionsError: string;
  initialRoute: TableRoute;
  loadingCollections: boolean;
  setConditions: Dispatch<SetStateAction<FilterCondition[]>>;
}

// A slideshow URL that carries sort context owns the sort for the render it
// Opens on; a plain visit uses the collection's saved structure.
let initialTableView = function initialTableView(
  collectionId: number | undefined,
  route: TableRoute,
): TableView {
  // No saved structure exists for the unsaved-collection draft route, so it
  // Opens on the defaults exactly as a fresh collection would.
  let savedState;
  if (collectionId == undefined) {
    savedState = defaultTableState();
  } else {
    savedState = loadTableState(collectionId);
  }

  if (route.kind !== "slideshow") {
    return savedState;
  }

  {
    const routeSortKey = route.slideshowSortKey,
      routeSortDirection = route.slideshowSortDirection;

    let sortKeyValue, sortDirectionValue;
    if (routeSortKey && validSortKeys.has(routeSortKey)) {
      sortKeyValue = routeSortKey;
    } else {
      sortKeyValue = savedState.sortKey;
    }

    if (routeSortDirection === "asc" || routeSortDirection === "desc") {
      sortDirectionValue = routeSortDirection;
    } else {
      sortDirectionValue = savedState.sortDirection;
    }
    return {
      ...savedState,
      sortDirection: sortDirectionValue,
      sortKey: sortKeyValue,
    };
  }
};

// The saved per-collection table structure: sort and visible columns. A
// Collection switch adopts that collection's saved structure during the same
// Render, so no commit paints the previous collection's sort or columns.
export const useTableViewState = function useTableViewState({
  collectionId,
  collections,
  collectionsError,
  initialRoute,
  loadingCollections,
  setConditions,
}: UseTableViewStateOptions) {
  const [tableView, setTableView] = useState<TableView>(() =>
      initialTableView(collectionId, initialRoute),
    ),
    [tableViewCollectionId, setTableViewCollectionId] = useState<
      number | undefined
    >(collectionId),
    // The payload the table is currently showing, so the save effect can tell a
    // User change from a collection switch or the initial load.
    savedTableViewRef = useRef<{
      collectionId: number | undefined;
      tableView: TableView;
    }>({ collectionId, tableView });

  if (tableViewCollectionId !== collectionId) {
    setTableViewCollectionId(collectionId);
    let value;
    if (collectionId == undefined) {
      value = defaultTableState();
    } else {
      value = loadTableState(collectionId);
    }
    setTableView(value);
  }

  {
    const { sortDirection, sortKey, visibleColumnKeys } = tableView;

    useEffect(() => {
      // Drops saved settings from before the per-collection table state.
      clearLegacyTableState();
    }, []);

    useEffect(() => {
      // A deleted collection leaves nobody to read its saved table structure.
      if (
        loadingCollections ||
        collectionsError ||
        !Array.isArray(collections)
      ) {
        return;
      }

      pruneTableStates(collections.map((collection) => collection.id));
    }, [collections, collectionsError, loadingCollections]);

    useEffect(() => {
      const saved = savedTableViewRef.current,
        switchedCollection = saved.collectionId !== collectionId,
        unchanged = saved.tableView === tableView;

      savedTableViewRef.current = { collectionId, tableView };

      // The first load and a collection switch adopt what storage already says;
      // Only a user change is written back. That keeps a slideshow link's sort
      // From rewriting the collection's saved one.
      if (switchedCollection || unchanged || collectionId == undefined) {
        return;
      }

      saveTableState(collectionId, tableView);
    }, [collectionId, tableView]);

    let removeFieldConditions = function removeFieldConditions(field: string) {
        setConditions((current) =>
          current.filter((condition) => condition.field !== field),
        );
      },
      toggleColumnVisibility = function toggleColumnVisibility(key: string) {
        if (!visibleColumnKeys.includes(key)) {
          const restoredColumns = hideableColumnKeys.filter(
            (currentKey) =>
              currentKey === key || visibleColumnKeys.includes(currentKey),
          );

          setTableView((current) => ({
            ...current,
            visibleColumnKeys: restoredColumns,
          }));
          return;
        }

        // Never leave the table with no field column at all: the permanent
        // Identity columns alone cannot be read as data.
        const remaining = visibleColumnKeys.filter(
          (currentKey) => currentKey !== key,
        );

        if (!keepsADataColumn(remaining)) {
          return;
        }

        // A hidden column must not keep hiding rows: drop its chips with it. The
        // Filter bar notices the field left its options and falls back to default.
        removeFieldConditions(key);

        let nextSortKey = sortKey,
          nextSortDirection = sortDirection;

        if (sortKey === key) {
          // The sorted column is about to disappear. Fall back to the first
          // Still-rendered sortable column (the display-order `id` when it is
          // Visible) so the active sort is always one of the rendered headers.
          const remainingVisible = tableColumns.filter(
              (column) => !column.hideable || remaining.includes(column.key),
            ),
            nextSortColumn =
              remainingVisible.find((column) => column.sortable) ??
              getTableColumn(defaultSortKey);

          nextSortKey = nextSortColumn?.key ?? defaultSortKey;
          nextSortDirection = "asc";
        }

        setTableView((current) => ({
          ...current,
          sortDirection: nextSortDirection,
          sortKey: nextSortKey,
          visibleColumnKeys: remaining,
        }));
      },
      toggleSort = function toggleSort(key: string) {
        setTableView((current) => {
          let sortDirectionValue: SortDirection;
          if (current.sortKey === key && current.sortDirection === "asc") {
            sortDirectionValue = "desc";
          } else {
            sortDirectionValue = "asc";
          }
          return {
            ...current,
            sortDirection: sortDirectionValue,
            sortKey: key,
          };
        });
      },
      // Columns are structure, not view state: Reset view restores the default
      // Order but leaves the collector's column choice alone.
      resetSort = function resetSort() {
        const defaults = defaultTableState();
        setTableView((current) => ({
          ...current,
          sortDirection: defaults.sortDirection,
          sortKey: defaults.sortKey,
        }));
      };

    return {
      resetSort,
      sortDirection,
      sortKey,
      toggleColumnVisibility,
      toggleSort,
      visibleColumnKeys,
    };
  }
};
