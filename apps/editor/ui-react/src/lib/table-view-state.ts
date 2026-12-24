import type DesktopTypes from "../types/desktop";
import type DomainTypes from "../types/domain";

// The column-preference rules both note tables share: which columns may be
// Hidden, what a saved list normalizes to, and which one field column must
// Stay visible. The storage shape stays with each screen; this module only
// Owns the rules.
const isDesktopTableStateBridge = function isDesktopTableStateBridge(
    bridge: DesktopTypes.NoteHarborDesktop | undefined,
  ): bridge is DesktopTableStateBridge {
    return (
      bridge !== undefined &&
      typeof bridge.getTableStates === "function" &&
      typeof bridge.setTableState === "function" &&
      typeof bridge.removeTableState === "function" &&
      typeof bridge.clearCollectionTableStates === "function"
    );
  },
  tableStateBridgeFor = function tableStateBridgeFor(
    bridge: DesktopTypes.NoteHarborDesktop | undefined,
  ): DesktopTableStateBridge | undefined {
    if (!isDesktopTableStateBridge(bridge)) {
      return undefined;
    }
    return {
      clearCollectionTableStates: async () =>
        bridge.clearCollectionTableStates(),
      getTableStates: async () => bridge.getTableStates(),
      removeTableState: async (key) => bridge.removeTableState(key),
      setTableState: async (key, state) => bridge.setTableState(key, state),
    };
  },
  getDesktopTableStateBridge = function getDesktopTableStateBridge():
    | DesktopTableStateBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    return tableStateBridgeFor(globalThis.noteHarborDesktop);
  },
  parseStoredTableState = function parseStoredTableState(
    rawValue: string,
  ): DomainTypes.StoredTableState {
    const parsedValue: unknown = JSON.parse(rawValue);

    if (parsedValue === null || typeof parsedValue !== "object") {
      throw new Error("Saved table state is not an object");
    }

    return Object.fromEntries(Object.entries(parsedValue));
  },
  defaultVisibleColumnKeysFor = function defaultVisibleColumnKeysFor(
    columns: readonly DomainTypes.TableColumn[],
  ): readonly string[] {
    return columns
      .filter((column) => column.hideable)
      .map((column) => column.key);
  },
  doesKeepADataColumnIn = function doesKeepADataColumnIn(
    columns: readonly DomainTypes.TableColumn[],
    columnKeys: readonly string[],
  ): boolean {
    return columnKeys.some(
      (key) => columns.find((column) => column.key === key)?.kind === "data",
    );
  },
  normalizeSavedVisibleColumnKeys = function normalizeSavedVisibleColumnKeys(
    columns: readonly DomainTypes.TableColumn[],
    savedValue: readonly unknown[],
    defaults: readonly string[],
  ): readonly string[] {
    const savedKeys = defaultVisibleColumnKeysFor(columns).filter((key) =>
      savedValue.includes(key),
    );
    if (doesKeepADataColumnIn(columns, savedKeys)) {
      return savedKeys;
    }
    return defaults;
  },
  normalizeVisibleColumnKeysFor = function normalizeVisibleColumnKeysFor(
    columns: readonly DomainTypes.TableColumn[],
    value?: unknown,
  ): readonly string[] {
    const defaults = defaultVisibleColumnKeysFor(columns);

    if (!Array.isArray(value)) {
      return defaults;
    }
    return normalizeSavedVisibleColumnKeys(columns, value, defaults);
  },
  // The one field column that must stay visible: once it is alone, its checkbox
  // Is disabled so the table cannot be reduced to identity columns only.
  lastVisibleDataColumnKeyIn = function lastVisibleDataColumnKeyIn(
    columns: readonly DomainTypes.TableColumn[],
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    const visibleDataKeys = columns
      .filter((column) => {
        const returnValue =
          column.hideable &&
          column.kind === "data" &&
          visibleColumnKeys.includes(column.key);
        return returnValue;
      })
      .map((column) => column.key);

    if (visibleDataKeys.length === 1) {
      return visibleDataKeys[0];
    }
    return undefined;
  },
  // Reads a stored table record without interpreting it. The caller owns the
  // Record's shape (sort + columns, or columns alone).
  readRawStoredTableState = function readRawStoredTableState(
    storageKey: string,
  ): string | undefined {
    let rawValue: ReturnType<typeof localStorage.getItem> = "";
    try {
      rawValue = localStorage.getItem(storageKey);
    } catch {
      localStorage.removeItem(storageKey);
      return undefined;
    }
    return rawValue ?? undefined;
  },
  readStoredTableState = function readStoredTableState(
    storageKey: string,
  ): DomainTypes.StoredTableState | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const rawValue = readRawStoredTableState(storageKey);

    if (rawValue === undefined || rawValue.length === 0) {
      return undefined;
    }

    try {
      return parseStoredTableState(rawValue);
    } catch {
      localStorage.removeItem(storageKey);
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

    localStorage.setItem(storageKey, JSON.stringify(value));
  },
  isTableStateRecord = function isTableStateRecord(
    value: unknown,
  ): value is DesktopTypes.TableStateRecord {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  },
  parseDesktopTableStates = function parseDesktopTableStates(
    value: unknown,
  ): Record<string, DesktopTypes.TableStateRecord> | undefined {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return undefined;
    }

    const entries: [string, DesktopTypes.TableStateRecord][] = [];
    for (const [key, entry] of Object.entries(value)) {
      if (isTableStateRecord(entry)) {
        entries.push([key, entry]);
      }
    }

    return Object.fromEntries(entries);
  },
  readDesktopTableStates = async function readDesktopTableStates(): Promise<
    Record<string, DesktopTypes.TableStateRecord> | undefined
  > {
    const bridge = getDesktopTableStateBridge();

    if (!bridge) {
      return undefined;
    }

    try {
      return parseDesktopTableStates(await bridge.getTableStates());
    } catch {
      return undefined;
    }
  },
  writeDesktopTableState = function writeDesktopTableState(
    key: string,
    value: DesktopTypes.TableStateRecord,
  ): void {
    const bridge = getDesktopTableStateBridge();

    if (!bridge) {
      return;
    }

    void (async function writeDesktopState(): Promise<void> {
      try {
        await bridge.setTableState(key, value);
      } catch {
        // Mirroring preferences is best effort.
      }
    })();
  },
  removeDesktopTableState = function removeDesktopTableState(
    key: string,
  ): void {
    const bridge = getDesktopTableStateBridge();

    if (!bridge) {
      return;
    }

    void (async function removeDesktopState(): Promise<void> {
      try {
        await bridge.removeTableState(key);
      } catch {
        // Mirroring preferences is best effort.
      }
    })();
  },
  clearDesktopCollectionTableStates =
    function clearDesktopCollectionTableStates(): void {
      const bridge = getDesktopTableStateBridge();

      if (!bridge) {
        return;
      }

      void (async function clearDesktopStates(): Promise<void> {
        try {
          await bridge.clearCollectionTableStates();
        } catch {
          // Mirroring preferences is best effort.
        }
      })();
    },
  tableViewStateModule = {
    clearDesktopCollectionTableStates,
    defaultVisibleColumnKeysFor,
    keepsADataColumnIn: doesKeepADataColumnIn,
    lastVisibleDataColumnKeyIn,
    normalizeVisibleColumnKeysFor,
    readDesktopTableStates,
    readStoredTableState,
    removeDesktopTableState,
    writeDesktopTableState,
    writeStoredTableState,
  };

// The desktop shell serves the UI from an embedded server on a random port,
// So every launch is a fresh `localStorage` origin. These bridge calls mirror
// Table structures into the file-backed preferences (keyed by collection id,
// Plus `allNotes`), and the hydraters refill `localStorage` before the app
// Mounts. The web build has no bridge and keeps using `localStorage` alone.
interface DesktopTableStateBridge {
  readonly getTableStates: NonNullable<
    DesktopTypes.NoteHarborDesktop["getTableStates"]
  >;
  readonly setTableState: NonNullable<
    DesktopTypes.NoteHarborDesktop["setTableState"]
  >;
  readonly removeTableState: NonNullable<
    DesktopTypes.NoteHarborDesktop["removeTableState"]
  >;
  readonly clearCollectionTableStates: NonNullable<
    DesktopTypes.NoteHarborDesktop["clearCollectionTableStates"]
  >;
}

export default tableViewStateModule;
