import { beforeEach, describe, expect, test } from "vitest";
import type { TableColumn } from "../types/domain";
import tableViewStateModule from "./table-view-state";

let {
  defaultVisibleColumnKeysFor,
  keepsADataColumnIn,
  lastVisibleDataColumnKeyIn,
  normalizeVisibleColumnKeysFor,
  readStoredTableState,
  writeStoredTableState,
} = tableViewStateModule;

const column = function column(
    overrides: Partial<TableColumn> & { key: string },
  ): TableColumn {
    return {
      align: "left",
      filterable: false,
      hideable: true,
      isTags: false,
      kind: "data",
      label: overrides.key,
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: true,
      sticky: false,
      width: undefined,
      ...overrides,
    };
  },
  columns: TableColumn[] = [
    column({ hideable: false, key: "thumbnail" }),
    column({ key: "catalog" }),
    column({ key: "denomination" }),
    column({ key: "grade" }),
  ];

describe("tableViewState", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("defaults to the hideable columns in model order", () => {
    expect.hasAssertions();
    expect(defaultVisibleColumnKeysFor(columns)).toStrictEqual([
      "catalog",
      "denomination",
      "grade",
    ]);
  });

  test("drops unknown keys and keeps the model order", () => {
    expect.hasAssertions();
    expect(
      normalizeVisibleColumnKeysFor(columns, ["grade", "missing", "catalog"]),
    ).toStrictEqual(["catalog", "grade"]);
  });

  test("falls back when no data column would remain", () => {
    expect.hasAssertions();
    expect(normalizeVisibleColumnKeysFor(columns, ["missing"])).toStrictEqual([
      "catalog",
      "denomination",
      "grade",
    ]);
    expect(normalizeVisibleColumnKeysFor(columns, undefined)).toStrictEqual([
      "catalog",
      "denomination",
      "grade",
    ]);
  });

  test("knows when a saved list keeps a data column", () => {
    expect.hasAssertions();
    expect(keepsADataColumnIn(columns, ["catalog"])).toBe(true);
    expect(keepsADataColumnIn(columns, ["missing"])).toBe(false);
  });

  test("names the last visible data column only when it is alone", () => {
    expect.hasAssertions();
    expect(lastVisibleDataColumnKeyIn(columns, ["catalog"])).toBe("catalog");
    expect(
      lastVisibleDataColumnKeyIn(columns, ["catalog", "grade"]),
    ).toBeUndefined();
  });

  test("round-trips a stored record and removes invalid JSON", () => {
    expect.hasAssertions();

    writeStoredTableState("test.table", { visibleColumnKeys: ["catalog"] });

    expect(readStoredTableState("test.table")).toStrictEqual({
      visibleColumnKeys: ["catalog"],
    });

    window.localStorage.setItem("test.broken", "{not json");

    expect(readStoredTableState("test.broken")).toBeUndefined();
    expect(window.localStorage.getItem("test.broken")).toBeNull();
  });
});
