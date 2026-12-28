/* oxlint-disable import/no-named-export -- Module exports its desktop bridge type beside the default object. */
import type DesktopTypes from "../types/desktop";
import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import tablePreferencesModule from "./table-preferences";

interface DesktopTableBridge {
  readonly clearCollectionTableStates: () => Promise<void>;
  readonly removeTableState: (key: string) => Promise<void>;
  readonly setTableState: (
    key: string,
    state: DesktopTypes.TableStateRecord,
  ) => Promise<void>;
}

const { defaultSortKey, tableColumns, validSortKeys } = tableColumnsModule,
  { TABLE_STATE_PREFIX } = tablePreferencesModule,
  LEGACY_COLUMNS_PREFIX = "noteharbor.notesTableColumns.",
  isRecord = function isRecord(
    value: unknown,
  ): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  },
  parseStoredTableState = function parseStoredTableState(
    raw: string | null,
  ): DomainTypes.StoredTableState | undefined {
    if (raw === null || raw.length === 0) {
      return undefined;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      throw new Error("Saved table state is not an object");
    }
    return Object.fromEntries(Object.entries(parsed));
  },
  readStoredTableState = function readStoredTableState(
    storageKey: string,
  ): DomainTypes.StoredTableState | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    try {
      return parseStoredTableState(localStorage.getItem(storageKey));
    } catch {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // Storage may be unavailable; resetting a bad value is best effort.
      }
      return undefined;
    }
  },
  writeStoredTableState = function writeStoredTableState(
    storageKey: string,
    value: unknown,
  ): void {
    if (typeof window === "undefined") {
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // Storage can be full or blocked; the in-memory view keeps working.
    }
  },
  desktopBridge = function desktopBridge(): DesktopTableBridge | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    const bridge: Partial<DesktopTypes.NoteHarborDesktop> =
        globalThis.noteHarborDesktop ?? {},
      { clearCollectionTableStates, removeTableState, setTableState } = bridge;
    if (
      typeof setTableState !== "function" ||
      typeof removeTableState !== "function" ||
      typeof clearCollectionTableStates !== "function"
    ) {
      return undefined;
    }
    return { clearCollectionTableStates, removeTableState, setTableState };
  },
  runBridgeWrite = function runBridgeWrite(
    operation: (bridge: DesktopTableBridge) => Promise<void>,
  ): void {
    const bridge = desktopBridge();
    if (!bridge) {
      return;
    }
    void Promise.try(async () => operation(bridge)).catch(() => {
      // Mirroring preferences is best effort.
    });
  },
  writeDesktopTableState = function writeDesktopTableState(
    key: string,
    state: DesktopTypes.TableStateRecord,
  ): void {
    runBridgeWrite(async (bridge) => bridge.setTableState(key, state));
  },
  removeDesktopTableState = function removeDesktopTableState(
    key: string,
  ): void {
    runBridgeWrite(async (bridge) => bridge.removeTableState(key));
  },
  clearDesktopCollectionTableStates =
    function clearDesktopCollectionTableStates(): void {
      runBridgeWrite(async (bridge) => bridge.clearCollectionTableStates());
    },
  hideableColumnKeys = function hideableColumnKeys(
    columns: readonly DomainTypes.TableColumn[],
  ): readonly string[] {
    return columns
      .filter((column) => column.hideable)
      .map((column) => column.key);
  },
  defaultVisibleColumnKeys = function defaultVisibleColumnKeys(
    columns: readonly DomainTypes.TableColumn[],
  ): readonly string[] {
    return hideableColumnKeys(columns);
  },
  normalizeVisibleColumnKeys = function normalizeVisibleColumnKeys(
    columns: readonly DomainTypes.TableColumn[],
    value: unknown,
  ): readonly string[] {
    if (!Array.isArray(value)) {
      return defaultVisibleColumnKeys(columns);
    }
    const hideable = hideableColumnKeys(columns),
      chosen = hideable.filter((key) => value.includes(key)),
      hasData = chosen.some(
        (key) => columns.find((column) => column.key === key)?.kind === "data",
      );
    if (hasData) {
      return chosen;
    }
    return defaultVisibleColumnKeys(columns);
  },
  isVisibleDataColumn = function isVisibleDataColumn(
    column: DomainTypes.TableColumn,
    visibleColumnKeys: readonly string[],
  ): boolean {
    return (
      column.hideable &&
      column.kind === "data" &&
      visibleColumnKeys.includes(column.key)
    );
  },
  lastVisibleDataColumnKey = function lastVisibleDataColumnKey(
    columns: readonly DomainTypes.TableColumn[],
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    const keys = columns
      .filter((column) => isVisibleDataColumn(column, visibleColumnKeys))
      .map((column) => column.key);
    if (keys.length !== 1) {
      return undefined;
    }
    return keys[0];
  },
  isPersistableCollectionId = function isPersistableCollectionId(
    collectionId: number | undefined,
  ): collectionId is number {
    return Number.isInteger(collectionId) && (collectionId ?? 0) > 0;
  },
  collectionStorageKey = function collectionStorageKey(
    collectionId: number,
  ): string {
    return `${TABLE_STATE_PREFIX}.${collectionId}`;
  },
  defaultCollectionTableState =
    function defaultCollectionTableState(): DomainTypes.VisibleTableState {
      return {
        sortDirection: "asc",
        sortKey: defaultSortKey,
        visibleColumnKeys: defaultVisibleColumnKeys(tableColumns),
      };
    },
  normalizeSortDirection = function normalizeSortDirection(
    value: unknown,
  ): DomainTypes.SortDirection {
    if (value === "desc") {
      return "desc";
    }
    return "asc";
  },
  normalizeStoredSortKey = function normalizeStoredSortKey(
    value: unknown,
  ): string {
    if (typeof value === "string" && validSortKeys.has(value)) {
      return value;
    }
    return defaultSortKey;
  },
  loadCollectionTableState = function loadCollectionTableState(
    collectionId: number | undefined,
  ): DomainTypes.VisibleTableState {
    if (!isPersistableCollectionId(collectionId)) {
      return defaultCollectionTableState();
    }
    const stored = readStoredTableState(collectionStorageKey(collectionId));
    if (!stored) {
      return defaultCollectionTableState();
    }
    return {
      sortDirection: normalizeSortDirection(stored.sortDirection),
      sortKey: normalizeStoredSortKey(stored.sortKey),
      visibleColumnKeys: normalizeVisibleColumnKeys(
        tableColumns,
        stored.visibleColumnKeys,
      ),
    };
  },
  saveCollectionTableState = function saveCollectionTableState(
    collectionId: number,
    state: DomainTypes.VisibleTableState,
  ): void {
    if (!isPersistableCollectionId(collectionId)) {
      return;
    }
    const record = {
      sortDirection: state.sortDirection,
      sortKey: state.sortKey,
      visibleColumnKeys: state.visibleColumnKeys,
    };
    writeStoredTableState(collectionStorageKey(collectionId), record);
    writeDesktopTableState(String(collectionId), record);
  },
  storedCollectionKeys = function storedCollectionKeys(): readonly string[] {
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(`${TABLE_STATE_PREFIX}.`) === true) {
        keys.push(key);
      }
    }
    return keys;
  },
  clearLegacyTableState = function clearLegacyTableState(): void {
    if (typeof window === "undefined") {
      return;
    }
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (
        key === TABLE_STATE_PREFIX ||
        key?.startsWith(LEGACY_COLUMNS_PREFIX) === true
      ) {
        keys.push(key);
      }
    }
    for (const key of keys) {
      localStorage.removeItem(key);
    }
  },
  pruneTableStates = function pruneTableStates(
    collectionIds: readonly number[],
  ): void {
    if (typeof window === "undefined") {
      return;
    }
    const live = new Set(collectionIds.map((id) => collectionStorageKey(id))),
      staleKeys = storedCollectionKeys().filter((key) => !live.has(key));
    for (const key of staleKeys) {
      localStorage.removeItem(key);
      const id = Number(key.slice(TABLE_STATE_PREFIX.length + 1));
      if (isPersistableCollectionId(id)) {
        removeDesktopTableState(String(id));
      }
    }
  },
  clearAllTableStates = function clearAllTableStates(): void {
    if (typeof window === "undefined") {
      return;
    }
    for (const key of storedCollectionKeys()) {
      localStorage.removeItem(key);
    }
    clearDesktopCollectionTableStates();
    clearLegacyTableState();
  },
  tableViewStateModule = {
    clearAllTableStates,
    clearLegacyTableState,
    collectionStorageKey,
    defaultCollectionTableState,
    defaultVisibleColumnKeys,
    lastVisibleDataColumnKey,
    loadCollectionTableState,
    normalizeVisibleColumnKeys,
    pruneTableStates,
    readStoredTableState,
    saveCollectionTableState,
    writeDesktopTableState,
    writeStoredTableState,
  };

export default tableViewStateModule;
