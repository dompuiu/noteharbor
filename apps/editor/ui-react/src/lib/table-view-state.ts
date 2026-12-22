import type DesktopTypes from "../types/desktop";
import type DomainTypes from "../types/domain";

// The column-preference rules both note tables share: which columns may be
// Hidden, what a saved list normalizes to, and which one field column must
// Stay visible. The storage shape stays with each screen; this module only
// Owns the rules.
const getDesktopTableStateBridge = function getDesktopTableStateBridge():
    | DesktopTableStateBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;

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
  ): DomainTypes.StoredTableState {
    const parsedValue: unknown = JSON.parse(rawValue);

    if (!parsedValue || typeof parsedValue !== "object") {
      throw new Error("Saved table state is not an object");
    }

    return parsedValue as DomainTypes.StoredTableState;
  },
  defaultVisibleColumnKeysFor = function defaultVisibleColumnKeysFor(
    columns: readonly DomainTypes.TableColumn[],
  ): string[] {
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
  normalizeVisibleColumnKeysFor = function normalizeVisibleColumnKeysFor(
    columns: readonly DomainTypes.TableColumn[],
    value?: unknown,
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

      if (doesKeepADataColumnIn(columns, savedKeys)) {
        return savedKeys;
      }
      return defaults;
    }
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
    let rawValue: ReturnType<typeof localStorage.getItem>;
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

    if (!rawValue) {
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
  readDesktopTableStates = async function readDesktopTableStates(): Promise<
    Record<string, DesktopTypes.TableStateRecord> | undefined
  > {
    const bridge = getDesktopTableStateBridge();

    if (!bridge) {
      return undefined;
    }

    let states: unknown;
    try {
      states = await bridge.getTableStates();
    } catch {
      return undefined;
    }

    if (!states || typeof states !== "object" || Array.isArray(states)) {
      return undefined;
    }

    return states as Record<string, DesktopTypes.TableStateRecord>;
  },
  writeDesktopTableState = function writeDesktopTableState(
    key: string,
    value: DesktopTypes.TableStateRecord,
  ): void {
    const bridge = getDesktopTableStateBridge();

    if (!bridge) {
      return;
    }

    void (async function writeDesktopState() {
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

    void (async function removeDesktopState() {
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

      void (async function clearDesktopStates() {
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
  getTableStates: NonNullable<DesktopTypes.NoteHarborDesktop["getTableStates"]>;
  setTableState: NonNullable<DesktopTypes.NoteHarborDesktop["setTableState"]>;
  removeTableState: NonNullable<
    DesktopTypes.NoteHarborDesktop["removeTableState"]
  >;
  clearCollectionTableStates: NonNullable<
    DesktopTypes.NoteHarborDesktop["clearCollectionTableStates"]
  >;
}

export default tableViewStateModule;
