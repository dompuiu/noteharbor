import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import tableColumnsModule from "../../src/lib/table-columns";

const {
    defaultSortKey,
    filterColumnKeys,
    getTableColumn,
    hideableColumnKeys,
    hideableColumns,
    hideableDataColumns,
    normalizeDenominationFilterValue,
    slideshowFilterKeys,
    sortableColumnKeys,
    tableColumns,
    validSortKeys,
  } = tableColumnsModule,
  column = function column(key: string): DomainTypes.TableColumn {
    const found = getTableColumn(key);

    if (!found) {
      throw new Error(`Missing column ${key}`);
    }

    return found;
  },
  isEndPinned = function isEndPinned(column: DomainTypes.TableColumn): boolean {
    return column.pin === "end";
  },
  columnKeyList = [
    "reorder",
    "selection",
    "id",
    "thumbnail",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
    "actions",
  ],
  columnLabelList = [
    "",
    "",
    "#",
    "Front",
    "Catalog #",
    "Denomination",
    "Date",
    "Company",
    "Grade",
    "Serial",
    "Tags",
    "ACTIONS",
  ],
  columnKeys = function columnKeys(): string[] {
    return tableColumns.map((column) => column.key);
  },
  columnLabels = function columnLabels(): string[] {
    return tableColumns.map((column) => column.label);
  },
  endPinnedKeys = function endPinnedKeys(): string[] {
    return tableColumns
      .filter((column) => isEndPinned(column))
      .map((column) => column.key);
  },
  filterKeyList = [
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ],
  hideableKeyList = [
    "id",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ],
  hideableDataKeyList = [
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ],
  registerColumnDescriptionTest =
    function registerColumnDescriptionTest(): void {
      test("describes every column once, in render order", () => {
        expect.hasAssertions();
        expect(columnKeys()).toStrictEqual(columnKeyList);
        expect(columnLabels()).toStrictEqual(columnLabelList);

        const keys = new Set(columnKeys());

        expect(keys.size).toBe(tableColumns.length);
        expect(endPinnedKeys()).toStrictEqual(["actions"]);
      });
    },
  registerFilterColumnTest = function registerFilterColumnTest(): void {
    test("keeps today's filter columns and prefix match modes", () => {
      expect.hasAssertions();
      expect(filterColumnKeys).toStrictEqual(filterKeyList);
      expect(column("catalog_number")).toMatchObject({
        isTags: false,
        matchMode: "catalogPrefix",
        multiple: true,
        normalize: undefined,
      });
      expect(column("denomination")).toMatchObject({
        isTags: false,
        matchMode: "includes",
        multiple: true,
        normalize: normalizeDenominationFilterValue,
      });
      expect(column("issue_date").multiple).toBe(true);
      expect(column("grade").multiple).toBe(true);
    });
  },
  registerMatchModeTest = function registerMatchModeTest(): void {
    test("marks single-value and tag filter match modes", () => {
      expect.hasAssertions();
      expect(column("grading_company")).toMatchObject({
        isTags: false,
        matchMode: "includes",
        multiple: false,
        normalize: undefined,
      });
      expect(column("serial")).toMatchObject({
        isTags: false,
        matchMode: "includes",
        multiple: false,
        normalize: undefined,
      });
      expect(column("tags").isTags).toBe(true);
    });
  },
  registerNonFilterableTest = function registerNonFilterableTest(): void {
    test("marks control columns as not filterable", () => {
      expect.hasAssertions();

      for (const key of [
        "reorder",
        "selection",
        "id",
        "thumbnail",
        "actions",
      ]) {
        expect(column(key)).toMatchObject({
          filterable: false,
          matchMode: undefined,
          slideshowFilter: false,
        });
      }
    });
  },
  registerSortableColumnsTest = function registerSortableColumnsTest(): void {
    test("sorts by the display-order id plus the data columns", () => {
      expect.hasAssertions();
      expect(sortableColumnKeys).toStrictEqual([
        "id",
        "catalog_number",
        "denomination",
        "issue_date",
        "grading_company",
        "grade",
        "serial",
        "tags",
      ]);
      expect(column("id").kind).toBe("order");
      expect(defaultSortKey).toBe("id");
    });
  },
  registerSortMembershipTest = function registerSortMembershipTest(): void {
    test("validates sort key membership", () => {
      expect.hasAssertions();
      expect(validSortKeys.has("id")).toBe(true);
      expect(validSortKeys.has("thumbnail")).toBe(false);
      expect(validSortKeys.has("reorder")).toBe(false);
    });
  },
  registerSlideshowFilterTest = function registerSlideshowFilterTest(): void {
    test("shares the slideshow filter parameters with the filter columns", () => {
      expect.hasAssertions();
      expect(slideshowFilterKeys).toStrictEqual(filterColumnKeys);

      for (const key of slideshowFilterKeys) {
        expect(column(key).slideshowFilter).toBe(true);
      }
    });
  },
  registerPickerChoicesTest = function registerPickerChoicesTest(): void {
    test("derives the picker's choices from hideable metadata", () => {
      expect.hasAssertions();
      expect(hideableColumns).toStrictEqual(
        tableColumns.filter((column) => column.hideable),
      );
      expect(hideableColumnKeys).toStrictEqual(hideableKeyList);
      // The permanent catalog column is data but not a choice; the one-column
      // Floor applies to the field columns the collector can hide.
      expect(hideableDataColumns.map((column) => column.key)).toStrictEqual(
        hideableDataKeyList,
      );
    });
  },
  registerCompactWidthTest = function registerCompactWidthTest(): void {
    test("keeps the control columns at their compact, content-sized widths", () => {
      expect.hasAssertions();
      expect(column("reorder")).toMatchObject({ width: 24 });
      expect(column("id")).toMatchObject({ width: 48 });
      expect(column("thumbnail")).toMatchObject({ width: 68 });
    });
  };

describe("table column model", () => {
  registerColumnDescriptionTest();
  registerFilterColumnTest();
  registerMatchModeTest();
  registerNonFilterableTest();
  registerSortableColumnsTest();
  registerSortMembershipTest();
  registerSlideshowFilterTest();
  registerPickerChoicesTest();
  registerCompactWidthTest();
});
