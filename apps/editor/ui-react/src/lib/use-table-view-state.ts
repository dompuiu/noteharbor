import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type { TableRoute } from "./table-route";
import notesTableStateModule from "./notes-table-state";
import tableColumnsModule from "./table-columns";

interface TableView {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly visibleColumnKeys: readonly string[];
}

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

interface UseTableViewPersistenceOptions {
  readonly collectionId: number | undefined;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
  readonly savedTableViewRef: {
    readonly current: {
      readonly collectionId: number | undefined;
      readonly tableView: TableView;
    };
  };
  readonly tableView: TableView;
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
const {
    clearLegacyTableState,
    defaultTableState,
    keepsADataColumn,
    loadTableState,
    pruneTableStates,
    saveTableState,
  } = notesTableStateModule,
  {
    defaultSortKey,
    getTableColumn,
    hideableColumnKeys,
    tableColumns,
    validSortKeys,
  } = tableColumnsModule,
  loadSavedTableView = function loadSavedTableView(
    collectionId: number | undefined,
  ): TableView {
    // No saved structure exists for the unsaved-collection draft route, so it
    // Opens on the defaults exactly as a fresh collection would.
    if (collectionId === undefined) {
      return defaultTableState();
    }
    return loadTableState(collectionId);
  },
  resolveRouteSortKey = function resolveRouteSortKey(
    routeSortKey: string | undefined,
    savedSortKey: string | undefined,
  ): string | undefined {
    if (
      routeSortKey !== undefined &&
      routeSortKey !== "" &&
      validSortKeys.has(routeSortKey)
    ) {
      return routeSortKey;
    }
    return savedSortKey;
  },
  resolveRouteSortDirection = function resolveRouteSortDirection(
    routeSortDirection: unknown,
    savedSortDirection: DomainTypes.SortDirection,
  ): DomainTypes.SortDirection {
    if (routeSortDirection === "asc" || routeSortDirection === "desc") {
      return routeSortDirection;
    }
    return savedSortDirection;
  },
  initialTableView = function initialTableView(
    collectionId: number | undefined,
    route: TableRoute,
  ): TableView {
    const savedState = loadSavedTableView(collectionId);

    if (route.kind !== "slideshow") {
      return savedState;
    }

    return {
      ...savedState,
      sortDirection: resolveRouteSortDirection(
        route.slideshowSortDirection,
        savedState.sortDirection,
      ),
      sortKey: resolveRouteSortKey(route.slideshowSortKey, savedState.sortKey),
    };
  },
  useTableViewStorage = function useTableViewStorage(
    collectionId: number | undefined,
    initialRoute: TableRoute,
  ): {
    savedTableViewRef: RefObject<{
      collectionId: number | undefined;
      tableView: TableView;
    }>;
    setTableView: Dispatch<SetStateAction<TableView>>;
    tableView: TableView;
  } {
    const [tableView, setTableView] = useState<TableView>(() =>
        initialTableView(collectionId, initialRoute),
      ),
      [tableViewCollectionId, setTableViewCollectionId] = useState<
        number | undefined
      >(collectionId),
      // The payload the table is currently showing, so the save effect can tell a
      // User change from a collection switch or the initial load.
      savedTableViewReference = useRef<{
        collectionId: number | undefined;
        tableView: TableView;
      }>({ collectionId, tableView });

    if (tableViewCollectionId !== collectionId) {
      setTableViewCollectionId(collectionId);
      setTableView(loadSavedTableView(collectionId));
    }

    return {
      savedTableViewRef: savedTableViewReference,
      setTableView,
      tableView,
    };
  },
  useTableViewPersistence = function useTableViewPersistence({
    collectionId,
    collections,
    collectionsError,
    loadingCollections,
    savedTableViewRef,
    tableView,
  }: UseTableViewPersistenceOptions): void {
    useEffect(() => {
      // Drops saved settings from before the per-collection table state.
      clearLegacyTableState();
    }, []);

    useEffect(() => {
      // A deleted collection leaves nobody to read its saved table structure.
      if (loadingCollections || collectionsError) {
        return;
      }

      pruneTableStates(collections.map((collection) => collection.id));
    }, [collections, collectionsError, loadingCollections]);

    useEffect(() => {
      const saved = savedTableViewRef.current,
        isSwitchedCollection = saved.collectionId !== collectionId,
        isUnchanged = saved.tableView === tableView;

      Reflect.set(savedTableViewRef, "current", { collectionId, tableView });

      // The first load and a collection switch adopt what storage already says;
      // Only a user change is written back. That keeps a slideshow link's sort
      // From rewriting the collection's saved one.
      if (isSwitchedCollection || isUnchanged || collectionId === undefined) {
        return;
      }

      saveTableState(collectionId, tableView);
    }, [collectionId, savedTableViewRef, tableView]);
  },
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
