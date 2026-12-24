import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import tableViewStateModule from "./table-view-state";

// Table *structure* is a per-collection preference: how the rows are ordered
// And which columns are on screen. Filters, the search query and the selected
// Rows are view state that dies with the view, so they never reach storage.
//
// One key per collection keeps every structural setting together and lets the
// Shape grow. The two older keys are dropped on load: the global table state
// (sort + filters) and the per-collection column list.
const {
    clearDesktopCollectionTableStates,
    defaultVisibleColumnKeysFor,
    keepsADataColumnIn,
    normalizeVisibleColumnKeysFor,
    readDesktopTableStates,
    readStoredTableState,
    removeDesktopTableState,
    writeDesktopTableState,
    writeStoredTableState,
  } = tableViewStateModule,
  { defaultSortKey, tableColumns, validSortKeys } = tableColumnsModule,
  tableStateStorageKeyPrefix = "noteharbor.notesTableState",
  legacyColumnsStorageKeyPrefix = "noteharbor.notesTableColumns",
  isPersistableCollectionId = function isPersistableCollectionId(
    collectionId: number,
  ): boolean {
    return Number.isInteger(collectionId) && collectionId > 0;
  },
  normalizeVisibleColumnKeys = function normalizeVisibleColumnKeys(
    value: unknown,
  ): readonly string[] {
    return normalizeVisibleColumnKeysFor(tableColumns, value);
  },
  storedTableStateKeys = function storedTableStateKeys(): readonly string[] {
    const keys: string[] = [];

    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);

      if (key?.startsWith(`${tableStateStorageKeyPrefix}.`) === true) {
        keys.push(key);
      }
    }

    return keys;
  },
  tableStateStorageKey = function tableStateStorageKey(
    collectionId: number,
  ): string {
    return `${tableStateStorageKeyPrefix}.${collectionId}`;
  },
  isRestorableTableState = function isRestorableTableState(
    collectionId: number,
    storageKey: string,
    tableState: unknown,
  ): boolean {
    return (
      isPersistableCollectionId(collectionId) &&
      tableState !== null &&
      tableState !== undefined &&
      typeof tableState === "object" &&
      !Array.isArray(tableState) &&
      localStorage.getItem(storageKey) === null
    );
  },
  hydrateStoredTableState = function hydrateStoredTableState(
    rawCollectionId: string,
    storedTableState: unknown,
  ): void {
    const collectionId = Number(rawCollectionId),
      storageKey = tableStateStorageKey(collectionId);

    if (
      String(collectionId) !== rawCollectionId ||
      !isRestorableTableState(collectionId, storageKey, storedTableState)
    ) {
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(storedTableState));
  },
  parseStoredSortKey = function parseStoredSortKey(value: unknown): string {
    if (typeof value === "string" && validSortKeys.has(value)) {
      return value;
    }
    return defaultSortKey;
  },
  parseStoredSortDirection = function parseStoredSortDirection(
    value: unknown,
  ): DomainTypes.SortDirection {
    if (value === "desc") {
      return "desc";
    }
    return "asc";
  },
  readTableState = function readTableState(
    collectionId: number,
  ): DomainTypes.VisibleTableState | undefined {
    const parsedValue = readStoredTableState(
      tableStateStorageKey(collectionId),
    );

    if (!parsedValue) {
      return undefined;
    }

    return {
      sortDirection: parseStoredSortDirection(parsedValue.sortDirection),
      sortKey: parseStoredSortKey(parsedValue.sortKey),
      visibleColumnKeys: normalizeVisibleColumnKeys(
        parsedValue.visibleColumnKeys,
      ),
    };
  },
  // Runs once before the app mounts. A `localStorage` key already present wins,
  // Because it belongs to the current session and is at least as new as the
  // File.
  hydrateDesktopTableStates =
    async function hydrateDesktopTableStates(): Promise<void> {
      if (typeof window === "undefined") {
        return;
      }

      const storedStates = await readDesktopTableStates();

      if (!storedStates) {
        return;
      }

      for (const [rawCollectionId, storedTableState] of Object.entries(
        storedStates,
      )) {
        hydrateStoredTableState(rawCollectionId, storedTableState);
      }
    },
  defaultVisibleColumnKeys =
    function defaultVisibleColumnKeys(): readonly string[] {
      return defaultVisibleColumnKeysFor(tableColumns);
    },
  defaultTableState =
    function defaultTableState(): DomainTypes.VisibleTableState {
      return {
        sortDirection: "asc",
        sortKey: defaultSortKey,
        visibleColumnKeys: defaultVisibleColumnKeys(),
      };
    },
  // Hiding is only a choice for field columns; at least one of them must stay
  // Visible so the table is never reduced to identity columns alone.
  doesKeepADataColumn = function doesKeepADataColumn(
    columnKeys: readonly string[],
  ): boolean {
    return keepsADataColumnIn(tableColumns, columnKeys);
  },
  loadTableState = function loadTableState(
    collectionId: number,
  ): DomainTypes.VisibleTableState {
    if (
      !isPersistableCollectionId(collectionId) ||
      typeof window === "undefined"
    ) {
      return defaultTableState();
    }

    const storedState = readTableState(collectionId);

    if (!storedState) {
      return defaultTableState();
    }

    return storedState;
  },
  saveTableState = function saveTableState(
    collectionId: number,
    tableState: DomainTypes.VisibleTableState,
  ): void {
    if (
      !isPersistableCollectionId(collectionId) ||
      typeof window === "undefined"
    ) {
      return;
    }

    const storedState = {
      sortDirection: tableState.sortDirection,
      sortKey: tableState.sortKey,
      visibleColumnKeys: tableState.visibleColumnKeys,
    };

    writeStoredTableState(tableStateStorageKey(collectionId), storedState);
    writeDesktopTableState(String(collectionId), storedState);
  },
  // A deleted collection cannot be visited again, so its saved structure would
  // Only leak. Pruning against the live collection list keeps one key per
  // Collection and no more.
  pruneStaleTableState = function pruneStaleTableState(key: string): void {
    localStorage.removeItem(key);

    const collectionId = Number(
      key.slice(`${tableStateStorageKeyPrefix}.`.length),
    );

    if (isPersistableCollectionId(collectionId)) {
      removeDesktopTableState(String(collectionId));
    }
  },
  pruneTableStates = function pruneTableStates(
    collectionIds: readonly number[],
  ): void {
    if (typeof window === "undefined") {
      return;
    }
    const liveKeys = new Set(
        collectionIds.map((id) => tableStateStorageKey(id)),
      ),
      staleKeys = storedTableStateKeys().filter((key) => !liveKeys.has(key));

    for (const key of staleKeys) {
      pruneStaleTableState(key);
    }
  },
  // The state this module replaces was written under a global key (with filters
  // And selection in it) and a per-collection column key. Nothing reads them any
  // More, so a single sweep keeps `localStorage` free of dead settings.
  legacyTableStateKeys = function legacyTableStateKeys(): string[] {
    const keys: string[] = [];

    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);

      if (
        key === tableStateStorageKeyPrefix ||
        key?.startsWith(`${legacyColumnsStorageKeyPrefix}.`) === true
      ) {
        keys.push(key);
      }
    }
    return keys;
  },
  clearLegacyTableState = function clearLegacyTableState(): void {
    if (typeof window === "undefined") {
      return;
    }
    for (const key of legacyTableStateKeys()) {
      localStorage.removeItem(key);
    }
  },
  // An import renumbers collections (and the archive itself renumbers them on
  // Export), so an id-keyed payload would attach to whatever collection lands on
  // That id next. Every collection's table structure starts fresh after a
  // Successful import; the All notes screen's own entry is not id-keyed and is
  // Left alone.
  clearAllTableStates = function clearAllTableStates(): void {
    if (typeof window === "undefined") {
      return;
    }

    for (const key of storedTableStateKeys()) {
      localStorage.removeItem(key);
    }

    clearDesktopCollectionTableStates();
    clearLegacyTableState();
  },
  notesTableStateModule = {
    clearAllTableStates,
    clearLegacyTableState,
    defaultTableState,
    defaultVisibleColumnKeys,
    hydrateDesktopTableStates,
    keepsADataColumn: doesKeepADataColumn,
    loadTableState,
    pruneTableStates,
    saveTableState,
    tableStateStorageKey,
  };

export default notesTableStateModule;
