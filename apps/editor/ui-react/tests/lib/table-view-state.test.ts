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
  columnDefaults: Readonly<Omit<DomainTypes.TableColumn, "key" | "label">> = {
    align: "left",
    filterable: false,
    hideable: true,
    isTags: false,
    kind: "data",
    matchMode: undefined,
    multiple: false,
    normalize: undefined,
    slideshowFilter: false,
    sortable: true,
    sticky: false,
    width: undefined,
  },
  column = function column(
    overrides: Readonly<Partial<DomainTypes.TableColumn>> & {
      readonly key: string;
    },
  ): DomainTypes.TableColumn {
    return { ...columnDefaults, label: overrides.key, ...overrides };
  },
  columns: DomainTypes.TableColumn[] = [
    column({ hideable: false, key: "thumbnail" }),
    column({ key: "catalog" }),
    column({ key: "denomination" }),
    column({ key: "grade" }),
  ],
  registerDefaultColumnsTest = function registerDefaultColumnsTest(): void {
    test("defaults to the hideable columns in model order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expect(defaultVisibleColumnKeysFor(columns)).toStrictEqual([
          "catalog",
          "denomination",
          "grade",
        ]);
      });
    });
  },
  registerUnknownKeysTest = function registerUnknownKeysTest(): void {
    test("drops unknown keys and keeps the model order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expect(
          normalizeVisibleColumnKeysFor(columns, [
            "grade",
            "missing",
            "catalog",
          ]),
        ).toStrictEqual(["catalog", "grade"]);
      });
    });
  },
  registerFallbackColumnsTest = function registerFallbackColumnsTest(): void {
    test("falls back when no data column would remain", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expect(
          normalizeVisibleColumnKeysFor(columns, ["missing"]),
        ).toStrictEqual(["catalog", "denomination", "grade"]);
        expect(normalizeVisibleColumnKeysFor(columns)).toStrictEqual([
          "catalog",
          "denomination",
          "grade",
        ]);
      });
    });
  },
  registerDataColumnCheckTest = function registerDataColumnCheckTest(): void {
    test("knows when a saved list keeps a data column", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expect(keepsADataColumnIn(columns, ["catalog"])).toBe(true);
        expect(keepsADataColumnIn(columns, ["missing"])).toBe(false);
      });
    });
  },
  registerAloneColumnTest = function registerAloneColumnTest(): void {
    test("names the last visible data column only when it is alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expect(lastVisibleDataColumnKeyIn(columns, ["catalog"])).toBe(
          "catalog",
        );
        expect(
          lastVisibleDataColumnKeyIn(columns, ["catalog", "grade"]),
        ).toBeUndefined();
      });
    });
  },
  registerStoredStateTest = function registerStoredStateTest(): void {
    test("round-trips a stored record and removes invalid JSON", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        writeStoredTableState("test.table", { visibleColumnKeys: ["catalog"] });

        expect(readStoredTableState("test.table")).toStrictEqual({
          visibleColumnKeys: ["catalog"],
        });

        localStorage.setItem("test.broken", "{not json");

        expect(readStoredTableState("test.broken")).toBeUndefined();
        expect(localStorage.getItem("test.broken")).toBeNull();
      });
    });
  };

describe("tableViewState", () => {
  registerDefaultColumnsTest();
  registerUnknownKeysTest();
  registerFallbackColumnsTest();
  registerDataColumnCheckTest();
  registerAloneColumnTest();
  registerStoredStateTest();
});
