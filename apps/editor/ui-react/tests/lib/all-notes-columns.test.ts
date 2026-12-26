import { type Mock, describe, expect, test, vi } from "vitest";
import allNotesColumnsModule from "../../src/lib/all-notes-columns";
import runWithSetupModule from "../support/run-with-setup";

const {
    allNotesDefaultSortKey,
    allNotesTableStateStorageKey,
    defaultAllNotesTableState,
    defaultAllNotesVisibleColumnKeys,
    hydrateDesktopAllNotesTableState,
    loadAllNotesTableState,
    saveAllNotesTableState,
  } = allNotesColumnsModule,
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
  storedJson = function storedJson(key: string): unknown {
    const rawValue = localStorage.getItem(key);

    if (rawValue === null) {
      throw new Error(`Missing stored value for ${key}`);
    }

    return JSON.parse(rawValue);
  },
  storeStoredState = function storeStoredState(
    state: Readonly<Record<string, unknown>>,
  ): void {
    localStorage.setItem(allNotesTableStateStorageKey, JSON.stringify(state));
  },
  runDefaults = function runDefaults(): void {
    expect(loadAllNotesTableState()).toStrictEqual({
      sortDirection: "asc",
      sortKey: undefined,
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });
    expect(defaultAllNotesTableState()).toStrictEqual(loadAllNotesTableState());
  },
  runRoundTrip = function runRoundTrip(): void {
    saveAllNotesTableState({
      sortDirection: "asc",
      sortKey: "issue_date",
      visibleColumnKeys: ["issue_date", "serial"],
    });

    expect(loadAllNotesTableState()).toStrictEqual({
      sortDirection: "asc",
      sortKey: "issue_date",
      visibleColumnKeys: ["issue_date", "serial"],
    });
  },
  runKeepsCollectionSort = function runKeepsCollectionSort(): void {
    storeStoredState({
      sortDirection: "desc",
      sortKey: allNotesDefaultSortKey,
      visibleColumnKeys: ["issue_date"],
    });

    expect(loadAllNotesTableState()).toMatchObject({
      sortDirection: "desc",
      sortKey: allNotesDefaultSortKey,
    });

    storeStoredState({
      sortDirection: "asc",
      sortKey: "serial",
      visibleColumnKeys: ["issue_date"],
    });

    expect(loadAllNotesTableState().sortKey).toBeUndefined();
  },
  runUnknownSortKey = function runUnknownSortKey(): void {
    storeStoredState({
      sortDirection: "sideways",
      sortKey: "not_a_column",
      visibleColumnKeys: ["id", "catalog_number"],
    });

    expect(loadAllNotesTableState()).toMatchObject({
      sortDirection: "asc",
      sortKey: undefined,
    });
  },
  runMirrorsSave = function runMirrorsSave(): void {
    const setTableState = vi.fn<() => Promise<void>>().mockResolvedValue();
    installBridge({ setTableState });

    saveAllNotesTableState({
      sortDirection: "desc",
      sortKey: "issue_date",
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });

    expect(setTableState).toHaveBeenCalledWith(
      "allNotes",
      storedJson(allNotesTableStateStorageKey),
    );
  },
  runHydratesSort = async function runHydratesSort(): Promise<void> {
    installBridge({
      getTableStates: vi.fn().mockResolvedValue({
        allNotes: {
          sortDirection: "asc",
          sortKey: "issue_date",
          visibleColumnKeys: ["id", "catalog_number", "issue_date"],
        },
      }),
    });

    await hydrateDesktopAllNotesTableState();

    expect(loadAllNotesTableState()).toMatchObject({
      sortDirection: "asc",
      sortKey: "issue_date",
    });
  },
  runLocalWins = async function runLocalWins(): Promise<void> {
    saveAllNotesTableState({
      sortDirection: "desc",
      sortKey: "grade",
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });
    installBridge({
      getTableStates: vi.fn().mockResolvedValue({
        allNotes: {
          sortDirection: "asc",
          sortKey: "issue_date",
          visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
        },
      }),
    });

    await hydrateDesktopAllNotesTableState();

    expect(loadAllNotesTableState().sortKey).toBe("grade");
  };

describe("all notes table state", () => {
  test("defaults to collection order with every column visible", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDefaults);
  });

  test("round-trips the sort and columns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRoundTrip);
  });

  test("keeps the collection sort and drops a sort on a hidden column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runKeepsCollectionSort);
  });
});

describe("all notes table state validation", () => {
  test("ignores an unknown sort key", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUnknownSortKey);
  });

  test("mirrors every save through the desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMirrorsSave);
  });
});

describe("all notes table state hydration", () => {
  test("hydrates the saved sort from the desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runHydratesSort);
  });

  test("a local value wins over the desktop copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runLocalWins);
  });
});
