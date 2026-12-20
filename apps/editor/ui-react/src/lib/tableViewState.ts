import type { NoteHarborDesktop, TableStateRecord } from "../types/desktop";
import type { StoredTableState, TableColumn } from "../types/domain";

// The column-preference rules both note tables share: which columns may be
// Hidden, what a saved list normalizes to, and which one field column must
// Stay visible. The storage shape stays with each screen; this module only
// Owns the rules.
let getDesktopTableStateBridge = function getDesktopTableStateBridge():
    | DesktopTableStateBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = window.noteHarborDesktop;

    if (
      !bridge ||
      typeof bridge.getTableStates !== "function" ||
      typeof bridge.setTableState !== "function" ||
      typeof bridge.removeTableState !== "function" ||
      typeof bridge.clearCollectionTableStates !== "function"
    ) {
      return undefined;
    }

    return {
      clearCollectionTableStates: () => bridge.clearCollectionTableStates!(),
      getTableStates: () => bridge.getTableStates!(),
      removeTableState: (key) => bridge.removeTableState!(key),
      setTableState: (key, state) => bridge.setTableState!(key, state),
    };
  },
  parseStoredTableState = function parseStoredTableState(
    rawValue: string,
  ): StoredTableState {
    const parsedValue: unknown = JSON.parse(rawValue);

    if (!parsedValue || typeof parsedValue !== "object") {
      throw new Error("Saved table state is not an object");
    }

    return parsedValue as StoredTableState;
  };

const defaultVisibleColumnKeysFor = function defaultVisibleColumnKeysFor(
    columns: readonly TableColumn[],
  ): string[] {
    return columns
      .filter((column) => column.hideable)
      .map((column) => column.key);
  },
  keepsADataColumnIn = function keepsADataColumnIn(
    columns: readonly TableColumn[],
    columnKeys: readonly string[],
  ): boolean {
    return columnKeys.some(
      (key) => columns.find((column) => column.key === key)?.kind === "data",
    );
  },
  normalizeVisibleColumnKeysFor = function normalizeVisibleColumnKeysFor(
    columns: readonly TableColumn[],
    value: unknown,
  ): string[] {
    const defaults = defaultVisibleColumnKeysFor(columns);

    if (!Array.isArray(value)) {
      return defaults;
    }

    {
      const savedValue: unknown[] = value,
        savedKeys = defaultVisibleColumnKeysFor(columns).filter((key) =>
          savedValue.includes(key),
        );

      if (keepsADataColumnIn(columns, savedKeys)) {
        return savedKeys;
      }
      return defaults;
    }
  },
  // The one field column that must stay visible: once it is alone, its checkbox
  // Is disabled so the table cannot be reduced to identity columns only.
  lastVisibleDataColumnKeyIn = function lastVisibleDataColumnKeyIn(
    columns: readonly TableColumn[],
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    const visibleDataKeys = columns
      .filter(
        (column) =>
          column.hideable &&
          column.kind === "data" &&
          visibleColumnKeys.includes(column.key),
      )
      .map((column) => column.key);

    if (visibleDataKeys.length === 1) {
      return visibleDataKeys[0];
    }
    return undefined;
  },
  // Reads a stored table record without interpreting it. The caller owns the
  // Record's shape (sort + columns, or columns alone).
  readStoredTableState = function readStoredTableState(
    storageKey: string,
  ): StoredTableState | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    try {
      const rawValue = window.localStorage.getItem(storageKey);

      if (!rawValue) {
        return undefined;
      }

      return parseStoredTableState(rawValue);
    } catch {
      window.localStorage.removeItem(storageKey);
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

    window.localStorage.setItem(storageKey, JSON.stringify(value));
  },
  readDesktopTableStates = async function readDesktopTableStates(): Promise<
    Record<string, TableStateRecord> | undefined
  > {
    const bridge = getDesktopTableStateBridge();

    if (!bridge) {
      return undefined;
    }

    try {
      const states: unknown = await bridge.getTableStates();

      if (!states || typeof states !== "object" || Array.isArray(states)) {
        return undefined;
      }

      return states as Record<string, TableStateRecord>;
    } catch {
      return undefined;
    }
  },
  writeDesktopTableState = function writeDesktopTableState(
    key: string,
    value: TableStateRecord,
  ): void {
    getDesktopTableStateBridge()
      ?.setTableState(key, value)
      .catch(() => {});
  },
  removeDesktopTableState = function removeDesktopTableState(
    key: string,
  ): void {
    getDesktopTableStateBridge()
      ?.removeTableState(key)
      .catch(() => {});
  },
  clearDesktopCollectionTableStates =
    function clearDesktopCollectionTableStates(): void {
      getDesktopTableStateBridge()
        ?.clearCollectionTableStates()
        .catch(() => {});
    },
  tableViewStateModule = {
    clearDesktopCollectionTableStates,
    defaultVisibleColumnKeysFor,
    keepsADataColumnIn,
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
  getTableStates: NonNullable<NoteHarborDesktop["getTableStates"]>;
  setTableState: NonNullable<NoteHarborDesktop["setTableState"]>;
  removeTableState: NonNullable<NoteHarborDesktop["removeTableState"]>;
  clearCollectionTableStates: NonNullable<
    NoteHarborDesktop["clearCollectionTableStates"]
  >;
}

export default tableViewStateModule;
