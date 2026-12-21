import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import runWithSetupModule from "../support/run-with-setup";
import tableViewStateModule from "../../src/lib/table-view-state";

const {
    defaultVisibleColumnKeysFor,
    keepsADataColumnIn,
    lastVisibleDataColumnKeyIn,
    normalizeVisibleColumnKeysFor,
    readStoredTableState,
    writeStoredTableState,
  } = tableViewStateModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
  },
  column = function column(
    overrides: Partial<DomainTypes.TableColumn> & { key: string },
  ): DomainTypes.TableColumn {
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
  columns: DomainTypes.TableColumn[] = [
    column({ hideable: false, key: "thumbnail" }),
    column({ key: "catalog" }),
    column({ key: "denomination" }),
    column({ key: "grade" }),
  ];

describe("tableViewState", () => {
  test("defaults to the hideable columns in model order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(defaultVisibleColumnKeysFor(columns)).toStrictEqual([
        "catalog",
        "denomination",
        "grade",
      ]);
    });
  });

  test("drops unknown keys and keeps the model order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(
        normalizeVisibleColumnKeysFor(columns, ["grade", "missing", "catalog"]),
      ).toStrictEqual(["catalog", "grade"]);
    });
  });

  test("falls back when no data column would remain", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(normalizeVisibleColumnKeysFor(columns, ["missing"])).toStrictEqual(
        ["catalog", "denomination", "grade"],
      );
      expect(normalizeVisibleColumnKeysFor(columns, undefined)).toStrictEqual([
        "catalog",
        "denomination",
        "grade",
      ]);
    });
  });

  test("knows when a saved list keeps a data column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(keepsADataColumnIn(columns, ["catalog"])).toBe(true);
      expect(keepsADataColumnIn(columns, ["missing"])).toBe(false);
    });
  });

  test("names the last visible data column only when it is alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(lastVisibleDataColumnKeyIn(columns, ["catalog"])).toBe("catalog");
      expect(
        lastVisibleDataColumnKeyIn(columns, ["catalog", "grade"]),
      ).toBeUndefined();
    });
  });

  test("round-trips a stored record and removes invalid JSON", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      writeStoredTableState("test.table", { visibleColumnKeys: ["catalog"] });

      expect(readStoredTableState("test.table")).toStrictEqual({
        visibleColumnKeys: ["catalog"],
      });

      localStorage.setItem("test.broken", "{not json");

      expect(readStoredTableState("test.broken")).toBeUndefined();
      expect(localStorage.getItem("test.broken")).toBeNull();
    });
  });
});
