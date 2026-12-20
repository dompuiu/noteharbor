import { beforeEach, describe, expect, test, vi } from "vitest";
import allNotesColumnsModule from "./all-notes-columns";

let {
  allNotesDefaultSortKey,
  allNotesTableStateStorageKey,
  defaultAllNotesTableState,
  defaultAllNotesVisibleColumnKeys,
  hydrateDesktopAllNotesTableState,
  loadAllNotesTableState,
  saveAllNotesTableState,
} = allNotesColumnsModule;

const installBridge = function installBridge(overrides = {}) {
    window.noteHarborDesktop = {
      clearCollectionTableStates: vi.fn().mockResolvedValue(undefined),
      getTableStates: vi.fn().mockResolvedValue({}),
      removeTableState: vi.fn().mockResolvedValue(undefined),
      setTableState: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    };

    return window.noteHarborDesktop;
  },
  storedJson = function storedJson(key: string): unknown {
    const rawValue = window.localStorage.getItem(key);

    if (rawValue == undefined) {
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
    expect(loadAllNotesTableState()).toStrictEqual({
      sortDirection: "asc",
      sortKey: undefined,
      visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
    });
    expect(defaultAllNotesTableState()).toStrictEqual(loadAllNotesTableState());
  });

  test("round-trips the sort and columns", () => {
    expect.hasAssertions();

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
  });

  test("keeps the collection sort and drops a sort on a hidden column", () => {
    expect.hasAssertions();

    window.localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortDirection: "desc",
        sortKey: allNotesDefaultSortKey,
        visibleColumnKeys: ["issue_date"],
      }),
    );

    expect(loadAllNotesTableState()).toMatchObject({
      sortDirection: "desc",
      sortKey: allNotesDefaultSortKey,
    });

    window.localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortDirection: "asc",
        sortKey: "serial",
        visibleColumnKeys: ["issue_date"],
      }),
    );

    expect(loadAllNotesTableState().sortKey).toBeUndefined();
  });

  test("ignores an unknown sort key", () => {
    expect.hasAssertions();

    window.localStorage.setItem(
      allNotesTableStateStorageKey,
      JSON.stringify({
        sortDirection: "sideways",
        sortKey: "not_a_column",
        visibleColumnKeys: ["id", "catalog_number"],
      }),
    );

    expect(loadAllNotesTableState()).toMatchObject({
      sortDirection: "asc",
      sortKey: undefined,
    });
  });

  test("mirrors every save through the desktop bridge", () => {
    expect.hasAssertions();

    const setTableState = vi.fn().mockResolvedValue(undefined);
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
  });

  test("hydrates the saved sort from the desktop bridge", async () => {
    expect.hasAssertions();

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
  });

  test("a local value wins over the desktop copy", async () => {
    expect.hasAssertions();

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
  });
});
