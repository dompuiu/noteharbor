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
import type TableView from "./table-view-state.types";
import notesTableStateModule from "./notes-table-state";
import tableColumnsModule from "./table-columns";

interface SavedTableViewState {
  readonly collectionId: number | undefined;
  readonly tableView: TableView;
}

interface StoredTableViewResult {
  readonly savedTableViewRef: RefObject<SavedTableViewState>;
  readonly setTableView: Dispatch<SetStateAction<TableView>>;
  readonly tableView: TableView;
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

const {
    clearLegacyTableState,
    defaultTableState,
    loadTableState,
    pruneTableStates,
    saveTableState,
  } = notesTableStateModule,
  { validSortKeys } = tableColumnsModule,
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
  useSyncedTableViewState = function useSyncedTableViewState(
    collectionId: number | undefined,
    initialRoute: TableRoute,
  ): {
    readonly setTableView: Dispatch<SetStateAction<TableView>>;
    readonly tableView: TableView;
  } {
    const [tableView, setTableView] = useState<TableView>(() =>
        initialTableView(collectionId, initialRoute),
      ),
      [tableViewCollectionId, setTableViewCollectionId] = useState<
        number | undefined
      >(collectionId);
    if (tableViewCollectionId !== collectionId) {
      setTableViewCollectionId(collectionId);
      setTableView(loadSavedTableView(collectionId));
    }
    return { setTableView, tableView };
  },
  useTableViewStorage = function useTableViewStorage(
    collectionId: number | undefined,
    initialRoute: TableRoute,
  ): StoredTableViewResult {
    const state = useSyncedTableViewState(collectionId, initialRoute),
      // The payload the table is currently showing, so the save effect can tell a
      // User change from a collection switch or the initial load.
      savedTableViewReference = useRef<SavedTableViewState>({
        collectionId,
        tableView: state.tableView,
      });
    return {
      savedTableViewRef: savedTableViewReference,
      setTableView: state.setTableView,
      tableView: state.tableView,
    };
  },
  useLegacyTableStateCleanup = function useLegacyTableStateCleanup(): void {
    useEffect(() => {
      // Drops saved settings from before the per-collection table state.
      clearLegacyTableState();
    }, []);
  },
  usePruneDeletedTableStates = function usePruneDeletedTableStates(
    collections: readonly DomainTypes.Collection[],
    collectionsError: string,
    areCollectionsLoading: boolean,
  ): void {
    useEffect(() => {
      // A deleted collection leaves nobody to read its saved table structure.
      if (areCollectionsLoading || collectionsError) {
        return;
      }
      pruneTableStates(collections.map((collection) => collection.id));
    }, [areCollectionsLoading, collections, collectionsError]);
  },
  // The first load and a collection switch adopt what storage already says;
  // Only a user change is written back. That keeps a slideshow link's sort
  // From rewriting the collection's saved one.
  savePersistedTableViewChange = function savePersistedTableViewChange(
    collectionId: number | undefined,
    savedTableViewReference: UseTableViewPersistenceOptions["savedTableViewRef"],
    tableView: TableView,
  ): void {
    const saved = savedTableViewReference.current,
      isSwitchedCollection = saved.collectionId !== collectionId,
      isUnchanged = saved.tableView === tableView;
    Reflect.set(savedTableViewReference, "current", {
      collectionId,
      tableView,
    });
    if (isSwitchedCollection || isUnchanged || collectionId === undefined) {
      return;
    }
    saveTableState(collectionId, tableView);
  },
  usePersistTableViewChange = function usePersistTableViewChange(
    collectionId: number | undefined,
    savedTableViewReference: UseTableViewPersistenceOptions["savedTableViewRef"],
    tableView: TableView,
  ): void {
    useEffect(() => {
      savePersistedTableViewChange(
        collectionId,
        savedTableViewReference,
        tableView,
      );
    }, [collectionId, savedTableViewReference, tableView]);
  },
  useTableViewPersistence = function useTableViewPersistence({
    collectionId,
    collections,
    collectionsError,
    loadingCollections,
    savedTableViewRef,
    tableView,
  }: UseTableViewPersistenceOptions): void {
    useLegacyTableStateCleanup();
    usePruneDeletedTableStates(
      collections,
      collectionsError,
      loadingCollections,
    );
    usePersistTableViewChange(collectionId, savedTableViewRef, tableView);
  },
  useTableViewStateStorageModule = {
    useTableViewPersistence,
    useTableViewStorage,
  };

export default useTableViewStateStorageModule;
