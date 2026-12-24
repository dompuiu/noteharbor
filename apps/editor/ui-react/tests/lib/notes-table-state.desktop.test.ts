import { describe, expect, test, vi } from "vitest";
import notesTableStateSupport from "./notes-table-state.support";
import runWithSetupModule from "../support/run-with-setup";

const {
    clearAllTableStates,
    collectionId,
    defaultTableState,
    hydrateDesktopTableStates,
    installBridge,
    loadTableState,
    nonObjectStateCollectionId,
    pruneTableStates,
    savedState,
    saveTableState,
    setupTest,
    storageKey,
    storedJson,
    tableStateStorageKey,
  } = notesTableStateSupport,
  installDesktopStates = function installDesktopStates(): void {
    installBridge({
      getTableStates: vi.fn().mockResolvedValue({
        "0": { sortKey: "id" },
        1: {
          sortDirection: "desc",
          sortKey: "denomination",
          visibleColumnKeys: ["id", "denomination"],
        },
        2: {
          sortDirection: "asc",
          sortKey: "grade",
          visibleColumnKeys: ["id", "grade"],
        },
        3: "not an object",
        ignored: { sortKey: "id" },
      }),
    });
  },
  runRestoresStates = async function runRestoresStates(): Promise<void> {
    installDesktopStates();

    await hydrateDesktopTableStates();

    expect(loadTableState(1)).toStrictEqual({
      sortDirection: "desc",
      sortKey: "denomination",
      visibleColumnKeys: ["id", "denomination"],
    });
    expect(loadTableState(2).sortKey).toBe("grade");
    expect(localStorage.getItem(tableStateStorageKey(0))).toBeNull();
    expect(
      localStorage.getItem(tableStateStorageKey(nonObjectStateCollectionId)),
    ).toBeNull();
  },
  runLocalWins = async function runLocalWins(): Promise<void> {
    localStorage.setItem(
      storageKey,
      savedState({ sortDirection: "asc", sortKey: "grade" }),
    );
    installBridge({
      getTableStates: vi.fn().mockResolvedValue({
        [collectionId]: {
          sortDirection: "desc",
          sortKey: "denomination",
          visibleColumnKeys: ["id", "denomination"],
        },
      }),
    });

    await hydrateDesktopTableStates();

    expect(loadTableState(collectionId).sortKey).toBe("grade");
  };

describe("desktop-backed table states", () => {
  test("restores every collection's saved structure before the first read", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRestoresStates);
  });
});

describe("desktop-backed table states part 2", () => {
  test("a structure already in localStorage wins over the file", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runLocalWins);
  });
});

describe("desktop-backed table states part 3", () => {
  test("writes every saved change through the desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const bridge = installBridge();

      saveTableState(collectionId, defaultTableState());

      expect(bridge.setTableState).toHaveBeenCalledWith(
        String(collectionId),
        storedJson(storageKey),
      );
    });
  });
});

describe("desktop-backed table states part 4", () => {
  test("prunes the desktop copy of a deleted collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const bridge = installBridge();
      saveTableState(1, defaultTableState());
      saveTableState(2, defaultTableState());
      bridge.removeTableState.mockClear();

      pruneTableStates([1]);

      expect(bridge.removeTableState).toHaveBeenCalledWith("2");
      expect(bridge.removeTableState).not.toHaveBeenCalledWith("1");
    });
  });
});

describe("desktop-backed table states part 5", () => {
  test("clears the desktop copy after an import", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const bridge = installBridge();

      clearAllTableStates();

      expect(bridge.clearCollectionTableStates).toHaveBeenCalled();
    });
  });
});
