import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { TableRoute } from "./table-route";
import type TableView from "./table-view-state.types";
import notesTableStateModule from "./notes-table-state";
import tableColumnsModule from "./table-columns";
import useTableViewStateStorageModule from "./use-table-view-state-storage";

interface UseTableViewStateOptions {
  readonly collectionId: number | undefined;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly initialRoute: TableRoute;
  readonly loadingCollections: boolean;
  readonly setConditions: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
}

interface HideColumnVisibilityOptions {
  readonly key: string;
  readonly removeFieldConditions: (field: string) => void;
  readonly setTableView: Dispatch<SetStateAction<TableView>>;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly visibleColumnKeys: readonly string[];
}

interface CreateTableViewActionsOptions {
  readonly setConditions: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
  readonly setTableView: Dispatch<SetStateAction<TableView>>;
  readonly tableView: TableView;
}

// A slideshow URL that carries sort context owns the sort for the render it
// Opens on; a plain visit uses the collection's saved structure.
const { defaultTableState, keepsADataColumn } = notesTableStateModule,
  { defaultSortKey, getTableColumn, hideableColumnKeys, tableColumns } =
    tableColumnsModule,
  { useTableViewPersistence, useTableViewStorage } =
    useTableViewStateStorageModule,
  restoreColumnVisibility = function restoreColumnVisibility(
    key: string,
    visibleColumnKeys: readonly string[],
    setTableView: Dispatch<SetStateAction<TableView>>,
  ): void {
    const restoredColumns = hideableColumnKeys.filter(
      (currentKey) =>
        currentKey === key || visibleColumnKeys.includes(currentKey),
    );

    setTableView((current) => {
      const returnValue = {
        ...current,
        visibleColumnKeys: restoredColumns,
      };
      return returnValue;
    });
  },
  resolveSortAfterHide = function resolveSortAfterHide(
    current: {
      readonly sortDirection: DomainTypes.SortDirection;
      readonly sortKey: string | undefined;
    },
    removedKey: string,
    remaining: readonly string[],
  ): { sortDirection: DomainTypes.SortDirection; sortKey: string | undefined } {
    if (current.sortKey !== removedKey) {
      return current;
    }

    // The sorted column is about to disappear. Fall back to the first
    // Still-rendered sortable column (the display-order `id` when it is
    // Visible) so the active sort is always one of the rendered headers.
    const remainingVisible = tableColumns.filter(
        (column) => !column.hideable || remaining.includes(column.key),
      ),
      nextSortColumn =
        remainingVisible.find((column) => column.sortable) ??
        getTableColumn(defaultSortKey);

    return {
      sortDirection: "asc",
      sortKey: nextSortColumn?.key ?? defaultSortKey,
    };
  },
  hideColumnVisibility = function hideColumnVisibility({
    key,
    removeFieldConditions,
    setTableView,
    sortDirection,
    sortKey,
    visibleColumnKeys,
  }: HideColumnVisibilityOptions): void {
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

    {
      const nextSort = resolveSortAfterHide(
        { sortDirection, sortKey },
        key,
        remaining,
      );

      setTableView((current) => {
        const returnValue = {
          ...current,
          sortDirection: nextSort.sortDirection,
          sortKey: nextSort.sortKey,
          visibleColumnKeys: remaining,
        };
        return returnValue;
      });
    }
  },
  createTableViewActions = function createTableViewActions({
    setConditions,
    setTableView,
    tableView,
  }: CreateTableViewActionsOptions): {
    resetSort: () => void;
    sortDirection: DomainTypes.SortDirection;
    sortKey: string | undefined;
    toggleColumnVisibility: (key: string) => void;
    toggleSort: (key: string) => void;
    visibleColumnKeys: readonly string[];
  } {
    const { sortDirection, sortKey, visibleColumnKeys } = tableView,
      removeFieldConditions = function removeFieldConditions(
        field: string,
      ): void {
        setConditions((current) =>
          current.filter((condition) => condition.field !== field),
        );
      },
      toggleColumnVisibility = function toggleColumnVisibility(
        key: string,
      ): void {
        if (!visibleColumnKeys.includes(key)) {
          restoreColumnVisibility(key, visibleColumnKeys, setTableView);
          return;
        }

        hideColumnVisibility({
          key,
          removeFieldConditions,
          setTableView,
          sortDirection,
          sortKey,
          visibleColumnKeys,
        });
      },
      toggleSort = function toggleSort(key: string): void {
        setTableView((current) => {
          let sortDirectionValue: DomainTypes.SortDirection = "asc";
          if (current.sortKey === key && current.sortDirection === "asc") {
            sortDirectionValue = "desc";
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
      resetSort = function resetSort(): void {
        const defaults = defaultTableState();
        setTableView((current) => {
          const returnValue = {
            ...current,
            sortDirection: defaults.sortDirection,
            sortKey: defaults.sortKey,
          };
          return returnValue;
        });
      };

    return {
      resetSort,
      sortDirection,
      sortKey,
      toggleColumnVisibility,
      toggleSort,
      visibleColumnKeys,
    };
  },
  // The saved per-collection table structure: sort and visible columns. A
  // Collection switch adopts that collection's saved structure during the same
  // Render, so no commit paints the previous collection's sort or columns.
  useTableViewState = function useTableViewState({
    collectionId,
    collections,
    collectionsError,
    initialRoute,
    loadingCollections,
    setConditions,
  }: UseTableViewStateOptions): {
    resetSort: () => void;
    sortDirection: DomainTypes.SortDirection;
    sortKey: string | undefined;
    toggleColumnVisibility: (key: string) => void;
    toggleSort: (key: string) => void;
    visibleColumnKeys: readonly string[];
  } {
    const { savedTableViewRef, setTableView, tableView } = useTableViewStorage(
      collectionId,
      initialRoute,
    );

    useTableViewPersistence({
      collectionId,
      collections,
      collectionsError,
      loadingCollections,
      savedTableViewRef,
      tableView,
    });

    return createTableViewActions({ setConditions, setTableView, tableView });
  };

export default useTableViewState;
