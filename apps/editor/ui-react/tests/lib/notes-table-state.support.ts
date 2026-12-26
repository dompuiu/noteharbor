import { type Mock, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import notesTableStateModule from "../../src/lib/notes-table-state";
import tableColumnsModule from "../../src/lib/table-columns";

const {
    clearAllTableStates,
    clearLegacyTableState,
    defaultTableState,
    defaultVisibleColumnKeys,
    hydrateDesktopTableStates,
    loadTableState,
    pruneTableStates,
    saveTableState,
    tableStateStorageKey,
  } = notesTableStateModule,
  { defaultSortKey } = tableColumnsModule,
  collectionId = 7,
  otherCollectionId = 12,
  nonObjectStateCollectionId = 3,
  storageKey = "noteharbor.notesTableState.7",
  savedState = function savedState(
    overrides: Readonly<Partial<DomainTypes.StoredTableState>> = {},
  ): string {
    return JSON.stringify({
      sortDirection: "desc",
      sortKey: "denomination",
      visibleColumnKeys: ["id", "denomination", "serial"],
      ...overrides,
    });
  },
  storedJson = function storedJson(key: string): unknown {
    const rawValue = localStorage.getItem(key);

    if (rawValue === null) {
      throw new Error(`Missing stored value for ${key}`);
    }

    return JSON.parse(rawValue);
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
  },
  installBridge = function installBridge(overrides = {}): {
    clearCollectionTableStates: Mock<() => Promise<void>>;
    getTableStates: Mock;
    removeTableState: Mock<() => Promise<void>>;
    setTableState: Mock<() => Promise<void>>;
  } {
    const bridge = {
      clearCollectionTableStates: vi
        .fn<() => Promise<void>>()
        .mockResolvedValue(),
      getTableStates: vi.fn().mockResolvedValue({}),
      removeTableState: vi.fn<() => Promise<void>>().mockResolvedValue(),
      setTableState: vi.fn<() => Promise<void>>().mockResolvedValue(),
      ...overrides,
    };

    vi.stubGlobal("noteHarborDesktop", bridge);

    return bridge;
  },
  notesTableStateSupport = {
    clearAllTableStates,
    clearLegacyTableState,
    collectionId,
    defaultSortKey,
    defaultTableState,
    defaultVisibleColumnKeys,
    hydrateDesktopTableStates,
    installBridge,
    loadTableState,
    nonObjectStateCollectionId,
    otherCollectionId,
    pruneTableStates,
    saveTableState,
    savedState,
    setupTest,
    storageKey,
    storedJson,
    tableStateStorageKey,
  };

export default notesTableStateSupport;
