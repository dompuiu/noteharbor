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

interface SortState {
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface TableViewActions {
  readonly resetSort: () => void;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toggleColumnVisibility: (key: string) => void;
  readonly toggleSort: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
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
  nextSortColumnFor = function nextSortColumnFor(
    remaining: readonly string[],
  ): ReturnType<typeof getTableColumn> {
    const remainingVisible = tableColumns.filter(
      (column) => !column.hideable || remaining.includes(column.key),
    );
    return (
      remainingVisible.find((column) => column.sortable) ??
      getTableColumn(defaultSortKey)
    );
  },
  fallbackSortState = function fallbackSortState(
    remaining: readonly string[],
  ): SortState {
    return {
      sortDirection: "asc",
      sortKey: nextSortColumnFor(remaining)?.key ?? defaultSortKey,
    };
  },
  resolveSortAfterHide = function resolveSortAfterHide(
    current: SortState,
    removedKey: string,
    remaining: readonly string[],
  ): SortState {
    if (current.sortKey !== removedKey) {
      return current;
    }

    // The sorted column is about to disappear. Fall back to the first
    // Still-rendered sortable column (the display-order `id` when it is
    // Visible) so the active sort is always one of the rendered headers.
    return fallbackSortState(remaining);
  },
  sortAfterOptions = function sortAfterOptions(
    options: HideColumnVisibilityOptions,
    remaining: readonly string[],
  ): SortState {
    return resolveSortAfterHide(
      { sortDirection: options.sortDirection, sortKey: options.sortKey },
      options.key,
      remaining,
    );
  },
  updatedHiddenTableView = function updatedHiddenTableView(
    current: TableView,
    nextSort: SortState,
    visibleColumnKeys: readonly string[],
  ): TableView {
    return {
      ...current,
      sortDirection: nextSort.sortDirection,
      sortKey: nextSort.sortKey,
      visibleColumnKeys,
    };
  },
  setHiddenTableState = function setHiddenTableState(
    options: HideColumnVisibilityOptions,
    remaining: readonly string[],
  ): void {
    const nextSort = sortAfterOptions(options, remaining);
    options.setTableView((current) => {
      const returnValue = updatedHiddenTableView(current, nextSort, remaining);
      return returnValue;
    });
  },
  hideColumnVisibility = function hideColumnVisibility(
    options: HideColumnVisibilityOptions,
  ): void {
    // Never leave the table with no field column at all: the permanent
    // Identity columns alone cannot be read as data.
    const remaining = options.visibleColumnKeys.filter(
      (currentKey) => currentKey !== options.key,
    );

    if (!keepsADataColumn(remaining)) {
      return;
    }

    // A hidden column must not keep hiding rows: drop its chips with it. The
    // Filter bar notices the field left its options and falls back to default.
    options.removeFieldConditions(options.key);
    setHiddenTableState(options, remaining);
  },
  createRemoveFieldConditions = function createRemoveFieldConditions(
    setConditions: CreateTableViewActionsOptions["setConditions"],
  ): (field: string) => void {
    return (field: string): void => {
      setConditions((current) =>
        current.filter((condition) => condition.field !== field),
      );
    };
  },
  hideOptionsFor = function hideOptionsFor(
    options: CreateTableViewActionsOptions,
    removeFieldConditions: (field: string) => void,
    key: string,
  ): HideColumnVisibilityOptions {
    const { sortDirection, sortKey, visibleColumnKeys } = options.tableView;

    return {
      key,
      removeFieldConditions,
      setTableView: options.setTableView,
      sortDirection,
      sortKey,
      visibleColumnKeys,
    };
  },
  createToggleColumnVisibility = function createToggleColumnVisibility(
    options: CreateTableViewActionsOptions,
    removeFieldConditions: (field: string) => void,
  ): (key: string) => void {
    const { visibleColumnKeys } = options.tableView;
    return (key: string): void => {
      if (!visibleColumnKeys.includes(key)) {
        restoreColumnVisibility(key, visibleColumnKeys, options.setTableView);
        return;
      }
      hideColumnVisibility(hideOptionsFor(options, removeFieldConditions, key));
    };
  },
  createToggleSort = function createToggleSort(
    setTableView: Dispatch<SetStateAction<TableView>>,
  ): (key: string) => void {
    return (key: string): void => {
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
    };
  },
  // Columns are structure, not view state: Reset view restores the default
  // Order but leaves the collector's column choice alone.
  createResetSort = function createResetSort(
    setTableView: Dispatch<SetStateAction<TableView>>,
  ): () => void {
    return (): void => {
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
  },
  buildTableViewActions = function buildTableViewActions(
    options: CreateTableViewActionsOptions,
    removeFieldConditions: (field: string) => void,
  ): TableViewActions {
    const { sortDirection, sortKey, visibleColumnKeys } = options.tableView;

    return {
      resetSort: createResetSort(options.setTableView),
      sortDirection,
      sortKey,
      toggleColumnVisibility: createToggleColumnVisibility(
        options,
        removeFieldConditions,
      ),
      toggleSort: createToggleSort(options.setTableView),
      visibleColumnKeys,
    };
  },
  createTableViewActions = function createTableViewActions(
    options: CreateTableViewActionsOptions,
  ): TableViewActions {
    const removeFieldConditions = createRemoveFieldConditions(
      options.setConditions,
    );

    return buildTableViewActions(options, removeFieldConditions);
  },
  tableViewPersistenceOptions = function tableViewPersistenceOptions(
    options: UseTableViewStateOptions,
    savedTableViewReference: Parameters<
      typeof useTableViewPersistence
    >[0]["savedTableViewRef"],
    tableView: TableView,
  ): Parameters<typeof useTableViewPersistence>[0] {
    return {
      collectionId: options.collectionId,
      collections: options.collections,
      collectionsError: options.collectionsError,
      loadingCollections: options.loadingCollections,
      savedTableViewRef: savedTableViewReference,
      tableView,
    };
  },
  // The saved per-collection table structure: sort and visible columns. A
  // Collection switch adopts that collection's saved structure during the same
  // Render, so no commit paints the previous collection's sort or columns.
  useTableViewState = function useTableViewState(
    options: UseTableViewStateOptions,
  ): TableViewActions {
    const { collectionId, initialRoute } = options,
      { savedTableViewRef, setTableView, tableView } = useTableViewStorage(
        collectionId,
        initialRoute,
      );

    useTableViewPersistence(
      tableViewPersistenceOptions(options, savedTableViewRef, tableView),
    );
    return createTableViewActions({
      setConditions: options.setConditions,
      setTableView,
      tableView,
    });
  };

export default useTableViewState;
