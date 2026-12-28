import type DesktopTypes from "../types/desktop";

const TABLE_STATE_PREFIX = "noteharbor.notesTableState",
  ALL_NOTES_TABLE_STATE_KEY = "noteharbor.allNotesTableState",
  getDesktopTableStateReader = function getDesktopTableStateReader():
    | (() => Promise<unknown>)
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    const bridge = globalThis.noteHarborDesktop,
      getTableStates = bridge?.getTableStates;
    if (typeof getTableStates !== "function" || !bridge) {
      return undefined;
    }
    return async function readTableStates(): Promise<unknown> {
      try {
        return await getTableStates.call(bridge);
      } catch {
        return undefined;
      }
    };
  },
  isPlainRecord = function isPlainRecord(
    value: unknown,
  ): value is Readonly<Record<string, unknown>> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  },
  parseDesktopTableStates = function parseDesktopTableStates(
    value: unknown,
  ): Record<string, DesktopTypes.TableStateRecord> | undefined {
    if (!isPlainRecord(value)) {
      return undefined;
    }
    const records: Record<string, DesktopTypes.TableStateRecord> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isPlainRecord(entry)) {
        Reflect.set(records, key, entry);
      }
    }
    return records;
  },
  readDesktopTableStates = async function readDesktopTableStates(): Promise<
    Record<string, DesktopTypes.TableStateRecord> | undefined
  > {
    const readTableStates = getDesktopTableStateReader();
    if (!readTableStates) {
      return undefined;
    }
    return parseDesktopTableStates(await readTableStates());
  },
  isPersistableCollectionId = function isPersistableCollectionId(
    collectionId: number,
  ): boolean {
    return Number.isInteger(collectionId) && collectionId > 0;
  },
  hydrateStoredTableState = function hydrateStoredTableState(
    rawCollectionId: string,
    storedTableState: unknown,
  ): void {
    const collectionId = Number(rawCollectionId),
      storageKey = `${TABLE_STATE_PREFIX}.${collectionId}`;
    if (
      String(collectionId) !== rawCollectionId ||
      !isPersistableCollectionId(collectionId) ||
      !isPlainRecord(storedTableState) ||
      localStorage.getItem(storageKey) !== null
    ) {
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(storedTableState));
  },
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
  hydrateDesktopAllNotesTableState =
    async function hydrateDesktopAllNotesTableState(): Promise<void> {
      if (typeof window === "undefined") {
        return;
      }
      const storedStates = await readDesktopTableStates(),
        tableState = storedStates?.allNotes;
      if (
        !isPlainRecord(tableState) ||
        localStorage.getItem(ALL_NOTES_TABLE_STATE_KEY) !== null
      ) {
        return;
      }
      localStorage.setItem(
        ALL_NOTES_TABLE_STATE_KEY,
        JSON.stringify(tableState),
      );
    },
  tablePreferencesModule = {
    ALL_NOTES_TABLE_STATE_KEY,
    TABLE_STATE_PREFIX,
    hydrateDesktopAllNotesTableState,
    hydrateDesktopTableStates,
    readDesktopTableStates,
  };

export default tablePreferencesModule;
