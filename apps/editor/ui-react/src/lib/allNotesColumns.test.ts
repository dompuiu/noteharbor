import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  allNotesDefaultSortKey,
  allNotesTableStateStorageKey,
  defaultAllNotesTableState,
  defaultAllNotesVisibleColumnKeys,
  hydrateDesktopAllNotesTableState,
  loadAllNotesTableState,
  saveAllNotesTableState,
} from "./allNotesColumns";

const installBridge = function installBridge(overrides = {}) {
    window.noteHarborDesktop = {
      getTableStates: vi.fn().mockResolvedValue({}),
      setTableState: vi.fn().mockResolvedValue(null),
      removeTableState: vi.fn().mockResolvedValue(undefined),
      clearCollectionTableStates: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    };

    return window.noteHarborDesktop;
  },
  storedJson = function storedJson(key: string): unknown {
    const rawValue = window.localStorage.getItem(key);

    if (rawValue === null) {
      throw new Error(`Missing stored value for ${key}`);
    }

    return JSON.parse(rawValue);
  };

beforeEach(() => {
  window.localStorage.clear();
  delete window.noteHarborDesktop;
});

describe("all notes table state", () => {
  test("defaults to collection order with every column visible", () => {
    expect.hasAssertions();
    expect(loadAllNotesTableState()).toEqual({
      sortKey: null,
      sortDirection: "asc",
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });
    expect(defaultAllNotesTableState()).toEqual(loadAllNotesTableState());
  });

  test("round-trips the sort and columns", () => {
    expect.hasAssertions();

    saveAllNotesTableState({
      sortKey: "issue_date",
      sortDirection: "asc",
      visibleColumnKeys: ["issue_date", "serial"],
    });

    expect(loadAllNotesTableState()).toEqual({
      sortKey: "issue_date",
      sortDirection: "asc",
      visibleColumnKeys: ["issue_date", "serial"],
    });
  });

  test("keeps the collection sort and drops a sort on a hidden column", () => {
    expect.hasAssertions();

    window.localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortKey: allNotesDefaultSortKey,
        sortDirection: "desc",
        visibleColumnKeys: ["issue_date"],
      }),
    );

    expect(loadAllNotesTableState()).toMatchObject({
      sortKey: allNotesDefaultSortKey,
      sortDirection: "desc",
    });

    window.localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortKey: "serial",
        sortDirection: "asc",
        visibleColumnKeys: ["issue_date"],
      }),
    );

    expect(loadAllNotesTableState().sortKey).toBeNull();
  });

  test("ignores an unknown sort key", () => {
    expect.hasAssertions();

    window.localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortKey: "not_a_column",
        sortDirection: "sideways",
        visibleColumnKeys: ["id", "catalog_number"],
      }),
    );

    expect(loadAllNotesTableState()).toMatchObject({
      sortKey: null,
      sortDirection: "asc",
    });
  });

  test("mirrors every save through the desktop bridge", () => {
    expect.hasAssertions();

    const setTableState = vi.fn().mockResolvedValue(null);
    installBridge({ setTableState });

    saveAllNotesTableState({
      sortKey: "issue_date",
      sortDirection: "desc",
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });

    expect(setTableState).toHaveBeenCalledWith(
      "allNotes",
      storedJson(allNotesTableStateStorageKey),
    );
  });

  test("hydrates the saved sort from the desktop bridge", async () => {
    expect.hasAssertions();

    installBridge({
      getTableStates: vi.fn().mockResolvedValue({
        allNotes: {
          sortKey: "issue_date",
          sortDirection: "asc",
          visibleColumnKeys: ["id", "catalog_number", "issue_date"],
        },
      }),
    });

    await hydrateDesktopAllNotesTableState();

    expect(loadAllNotesTableState()).toMatchObject({
      sortKey: "issue_date",
      sortDirection: "asc",
    });
  });

  test("a local value wins over the desktop copy", async () => {
    expect.hasAssertions();

    saveAllNotesTableState({
      sortKey: "grade",
      sortDirection: "desc",
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });
    installBridge({
      getTableStates: vi.fn().mockResolvedValue({
        allNotes: {
          sortKey: "issue_date",
          sortDirection: "asc",
          visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
        },
      }),
    });

    await hydrateDesktopAllNotesTableState();

    expect(loadAllNotesTableState().sortKey).toBe("grade");
  });
});
