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
  };

describe("table column model", () => {
  test("describes every column once, in render order", () => {
    expect.hasAssertions();
    expect(tableColumns.map((column) => column.key)).toStrictEqual([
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
    ]);
    expect(tableColumns.map((column) => column.label)).toStrictEqual([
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
    ]);

    const columnKeys = new Set(tableColumns.map((column) => column.key));

    expect(columnKeys.size).toBe(tableColumns.length);
    expect(
      tableColumns
        .filter((column) => isEndPinned(column))
        .map((column) => column.key),
    ).toStrictEqual(["actions"]);
  });

  test("keeps today's filter columns and prefix match modes", () => {
    expect.hasAssertions();
    expect(filterColumnKeys).toStrictEqual([
      "catalog_number",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);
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

  test("marks control columns as not filterable", () => {
    expect.hasAssertions();

    for (const key of ["reorder", "selection", "id", "thumbnail", "actions"]) {
      expect(column(key)).toMatchObject({
        filterable: false,
        matchMode: undefined,
        slideshowFilter: false,
      });
    }
  });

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

  test("validates sort key membership", () => {
    expect.hasAssertions();
    expect(validSortKeys.has("id")).toBe(true);
    expect(validSortKeys.has("thumbnail")).toBe(false);
    expect(validSortKeys.has("reorder")).toBe(false);
  });

  test("shares the slideshow filter parameters with the filter columns", () => {
    expect.hasAssertions();
    expect(slideshowFilterKeys).toStrictEqual(filterColumnKeys);

    for (const key of slideshowFilterKeys) {
      expect(column(key).slideshowFilter).toBe(true);
    }
  });

  test("derives the picker's choices from hideable metadata", () => {
    expect.hasAssertions();
    expect(hideableColumns).toStrictEqual(
      tableColumns.filter((column) => column.hideable),
    );
    expect(hideableColumnKeys).toStrictEqual([
      "id",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);
    // The permanent catalog column is data but not a choice; the one-column
    // Floor applies to the field columns the collector can hide.
    expect(hideableDataColumns.map((column) => column.key)).toStrictEqual([
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);
  });

  test("keeps the control columns at their compact, content-sized widths", () => {
    expect.hasAssertions();
    expect(column("reorder")).toMatchObject({ width: 24 });
    expect(column("id")).toMatchObject({ width: 48 });
    expect(column("thumbnail")).toMatchObject({ width: 68 });
  });
});
