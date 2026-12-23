import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import tableColumnsModule from "../../src/lib/table-columns";

const {
    defaultSortKey,
    filterColumnKeys,
    firstPinnedEndKey,
    getTableColumn,
    hideableColumnKeys,
    hideableColumns,
    hideableDataColumns,
    lastStickyKey,
    matchesSearchQuery,
    normalizeDenominationFilterValue,
    searchColumnKeys,
    slideshowFilterKeys,
    sortableColumnKeys,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
    tableColumns,
    validSortKeys,
  } = tableColumnsModule,
  { makeNote } = fixturesModule,
  ACTIONS_COLUMN_WIDTH = 54,
  TABLE_WIDTH = 1600,
  NARROW_TABLE_WIDTH = 1200,
  SCROLLBAR_GUTTER_WIDTH = 14,
  REORDER_COLUMN_WIDTH = 24,
  SELECTION_COLUMN_WIDTH = 44,
  ID_COLUMN_WIDTH = 48,
  THUMBNAIL_COLUMN_WIDTH = 68,
  CATALOG_WEIGHT = 116,
  DENOMINATION_WEIGHT = 200,
  ISSUE_DATE_WEIGHT = 110,
  GRADING_COMPANY_WEIGHT = 96,
  GRADE_WEIGHT = 110,
  SERIAL_WEIGHT = 132,
  TAGS_WEIGHT = 180,
  RENDERED_SELECTION_WIDTH = 50,
  RENDERED_THUMBNAIL_WIDTH = 60,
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
  hasNonEndPin = function hasNonEndPin(
    column: DomainTypes.TableColumn,
  ): boolean {
    return column.pin !== undefined && column.pin !== "end";
  },
  measureWeightedColumnWidths = function measureWeightedColumnWidths(): {
    available: number;
    weightTotal: number;
    widths: Record<string, number>;
  } {
    const widths = tableColumnWidths(
        tableColumns,
        TABLE_WIDTH,
        SCROLLBAR_GUTTER_WIDTH,
      ),
      available =
        TABLE_WIDTH -
        SCROLLBAR_GUTTER_WIDTH -
        (REORDER_COLUMN_WIDTH +
          SELECTION_COLUMN_WIDTH +
          ID_COLUMN_WIDTH +
          THUMBNAIL_COLUMN_WIDTH +
          ACTIONS_COLUMN_WIDTH),
      weightTotal =
        CATALOG_WEIGHT +
        DENOMINATION_WEIGHT +
        ISSUE_DATE_WEIGHT +
        GRADING_COMPANY_WEIGHT +
        GRADE_WEIGHT +
        SERIAL_WEIGHT +
        TAGS_WEIGHT;

    return { available, weightTotal, widths };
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

describe("table column sizing and pinning", () => {
  // The actions header has no visible label, so the column only has to fit
  // The 30px row menu button plus the compact 8px of cell padding.
  test("sizes the actions column for the row menu button", () => {
    expect.hasAssertions();
    expect(column("actions").width).toBe(ACTIONS_COLUMN_WIDTH);
  });

  test("gives every data column a positive flex weight", () => {
    expect.hasAssertions();

    const dataColumns = tableColumns.filter((column) => column.kind === "data");

    for (const column of dataColumns) {
      expect(column.width).toBeTypeOf("number");
      expect(column.width).toBeGreaterThan(0);
    }
  });

  test("marks which columns pin and which stay permanent", () => {
    expect.hasAssertions();
    expect(
      tableColumns
        .filter((column) => column.sticky)
        .map((column) => column.key),
    ).toStrictEqual([
      "reorder",
      "selection",
      "id",
      "thumbnail",
      "catalog_number",
    ]);
    expect(
      tableColumns
        .filter((column) => !column.hideable)
        .map((column) => column.key),
    ).toStrictEqual([
      "reorder",
      "selection",
      "thumbnail",
      "catalog_number",
      "actions",
    ]);
  });
});

describe("tableColumnWidths", () => {
  test("keeps control columns exact and fills the table width", () => {
    expect.hasAssertions();

    const { widths } = measureWeightedColumnWidths(),
      total = tableColumns.reduce((sum, column) => sum + widths[column.key], 0);

    expect(widths).toMatchObject({
      actions: 54,
      id: 48,
      reorder: 24,
      selection: 44,
      thumbnail: 68,
    });
    expect(total).toBeCloseTo(TABLE_WIDTH - SCROLLBAR_GUTTER_WIDTH);
  });

  test("scales data columns by weight", () => {
    expect.hasAssertions();

    const { available, weightTotal, widths } = measureWeightedColumnWidths();

    expect(widths.catalog_number).toBeCloseTo(
      (available * CATALOG_WEIGHT) / weightTotal,
    );
    expect(widths.denomination).toBeCloseTo(
      (available * DENOMINATION_WEIGHT) / weightTotal,
    );
    expect(widths.tags).toBeCloseTo((available * TAGS_WEIGHT) / weightTotal);
  });

  test("gives the denomination the largest share", () => {
    expect.hasAssertions();

    const { widths } = measureWeightedColumnWidths();

    // The row's primary label earns the largest share, so the wide value sits
    // Where the eye lands first instead of in the narrowest data column.
    expect(widths.denomination).toBeGreaterThan(widths.tags);
    expect(widths.denomination).toBeGreaterThan(widths.serial);
  });

  test("shrinks the data columns but not the control columns on a narrow table", () => {
    expect.hasAssertions();

    const wide = tableColumnWidths(
        tableColumns,
        TABLE_WIDTH,
        SCROLLBAR_GUTTER_WIDTH,
      ),
      narrow = tableColumnWidths(
        tableColumns,
        NARROW_TABLE_WIDTH,
        SCROLLBAR_GUTTER_WIDTH,
      );

    expect(narrow.id).toBe(wide.id);
    expect(narrow.thumbnail).toBe(wide.thumbnail);
    expect(narrow.denomination).toBeLessThan(wide.denomination);
  });

  test("gives a hidden column's share to the remaining data columns", () => {
    expect.hasAssertions();

    const withoutTags = tableColumns.filter((column) => column.key !== "tags"),
      withTags = tableColumnWidths(
        tableColumns,
        TABLE_WIDTH,
        SCROLLBAR_GUTTER_WIDTH,
      ),
      widths = tableColumnWidths(
        withoutTags,
        TABLE_WIDTH,
        SCROLLBAR_GUTTER_WIDTH,
      );

    expect(widths.tags).toBeUndefined();
    expect(widths.serial).toBeGreaterThan(withTags.serial);
    expect(widths.id).toBe(ID_COLUMN_WIDTH);
  });
});

describe("stickyOffsets", () => {
  test("accumulates the declared widths of the pinned columns in table order", () => {
    expect.hasAssertions();
    expect(stickyOffsets()).toStrictEqual({
      catalog_number: 184,
      id: 68,
      reorder: 0,
      selection: 24,
      thumbnail: 116,
    });
  });

  test("skips a scrolling column between pinned columns, so the offsets leave no gap", () => {
    expect.hasAssertions();

    const interleaved = [
      { key: "first", sticky: true, width: 10 },
      { key: "middle", sticky: false, width: 20 },
      { key: "last", sticky: true, width: 30 },
    ];

    expect(stickyOffsets(interleaved)).toStrictEqual({ first: 0, last: 10 });
  });

  test("leaves no gap when a middle pinned column is hidden", () => {
    expect.hasAssertions();

    const withoutThumbnail = tableColumns.filter(
        (column) => column.key !== "thumbnail",
      ),
      offsets = stickyOffsets(withoutThumbnail);

    expect(offsets).toStrictEqual({
      catalog_number:
        REORDER_COLUMN_WIDTH + SELECTION_COLUMN_WIDTH + ID_COLUMN_WIDTH,
      id: 68,
      reorder: 0,
      selection: 24,
    });
  });

  test("gives no offset to scrolling columns", () => {
    expect.hasAssertions();

    const offsets = stickyOffsets();

    expect(offsets.denomination).toBeUndefined();
    expect(offsets.serial).toBeUndefined();
  });

  test("uses rendered widths when the pinned columns flex", () => {
    expect.hasAssertions();

    const offsets = stickyOffsets(tableColumns, {
      selection: 50,
      thumbnail: 60,
    });

    expect(offsets).toStrictEqual({
      catalog_number:
        REORDER_COLUMN_WIDTH +
        RENDERED_SELECTION_WIDTH +
        ID_COLUMN_WIDTH +
        RENDERED_THUMBNAIL_WIDTH,
      id: REORDER_COLUMN_WIDTH + RENDERED_SELECTION_WIDTH,
      reorder: 0,
      selection: REORDER_COLUMN_WIDTH,
      thumbnail:
        REORDER_COLUMN_WIDTH + RENDERED_SELECTION_WIDTH + ID_COLUMN_WIDTH,
    });
  });
});

describe("lastStickyKey", () => {
  test("marks the right-most pinned column as the end of the block", () => {
    expect.hasAssertions();
    expect(lastStickyKey(tableColumns)).toBe("catalog_number");
  });

  test("moves the end marker when the right-most pinned column is hidden", () => {
    expect.hasAssertions();

    const withoutCatalog = tableColumns.filter(
      (column) => column.key !== "catalog_number",
    );

    expect(lastStickyKey(withoutCatalog)).toBe("thumbnail");
  });

  test("has no end marker when nothing pins", () => {
    expect.hasAssertions();
    expect(lastStickyKey([])).toBeUndefined();
  });
});

describe("stickyRightOffsets", () => {
  test("pins the row actions to the right edge", () => {
    expect.hasAssertions();
    expect(stickyRightOffsets()).toStrictEqual({ actions: 0 });
  });

  test("stacks end-pinned columns from the right", () => {
    expect.hasAssertions();

    const columns = [
      { key: "actions", pin: "end" as const, width: 54 },
      { key: "trailing", pin: "end" as const, width: 20 },
    ];

    expect(stickyRightOffsets(columns)).toStrictEqual({
      actions: 20,
      trailing: 0,
    });
  });

  test("ignores left-pinned and scrolling columns", () => {
    expect.hasAssertions();

    const offsets = stickyRightOffsets(tableColumns);

    expect(offsets.reorder).toBeUndefined();
    expect(offsets.selection).toBeUndefined();
    expect(offsets.tags).toBeUndefined();
  });

  test("uses rendered widths when the end pin flexes", () => {
    expect.hasAssertions();
    expect(stickyRightOffsets(tableColumns, { actions: 44 })).toStrictEqual({
      actions: 0,
    });
  });
});

describe("firstPinnedEndKey", () => {
  test("marks the left edge of the right-pinned block", () => {
    expect.hasAssertions();
    expect(firstPinnedEndKey(tableColumns)).toBe("actions");
  });

  test("has no right-pinned edge when nothing pins to the end", () => {
    expect.hasAssertions();
    expect(
      firstPinnedEndKey(tableColumns.filter((column) => hasNonEndPin(column))),
    ).toBeUndefined();
  });
});

describe("matchesSearchQuery", () => {
  const searchNote = makeNote({
    catalog_number: "Fr. 2300",
    denomination: "Two Dollars",
    display_order: 7,
    grade: "65 EPQ",
    grading_company: "PMG",
    id: 7,
    issue_date: "1917",
    serial: "SER-9001",
    tags: [
      { id: 1, name: "star note" },
      { id: 2, name: "large size" },
    ],
  });

  test("searches every data column and tag names", () => {
    expect.hasAssertions();
    expect(searchColumnKeys).toStrictEqual([
      "catalog_number",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);

    for (const query of [
      "9001",
      "2300",
      "two dollars",
      "pmg",
      "65 epq",
      "1917",
      "STAR NOTE",
    ]) {
      expect(matchesSearchQuery(searchNote, query)).toBe(true);
    }
  });

  test("is case-insensitive and substring-based", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "fr. 2300")).toBe(true);
    expect(matchesSearchQuery(searchNote, "2300")).toBe(true);
    expect(matchesSearchQuery(searchNote, "  2300  ")).toBe(true);
  });

  test("rejects a note that matches none of the fields", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "silver certificate")).toBe(false);
  });

  test("does not match missing fields as the string undefined", () => {
    expect.hasAssertions();

    const note = makeNote({
      catalog_number: undefined,
      denomination: undefined,
      grade: undefined,
      grading_company: undefined,
      issue_date: undefined,
      serial: undefined,
      tags: [],
    });

    expect(matchesSearchQuery(note, "undefined")).toBe(false);
  });

  test("normalises the denomination so 1000 finds a stored $1,000", () => {
    expect.hasAssertions();

    const note = { ...searchNote, denomination: "$1,000" };

    expect(matchesSearchQuery(note, "1000")).toBe(true);
    expect(matchesSearchQuery(note, "1,000")).toBe(true);
    expect(matchesSearchQuery(note, "$1,000")).toBe(true);
    expect(matchesSearchQuery(note, "1000.50")).toBe(false);
  });

  test("an empty query keeps every note", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "")).toBe(true);
    // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
    expect(matchesSearchQuery(searchNote, " ".repeat(3))).toBe(true);
    expect(matchesSearchQuery(searchNote)).toBe(true);
  });

  test("matches tag names without matching tag ids", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "star")).toBe(true);
    expect(matchesSearchQuery(searchNote, "large size")).toBe(true);
    expect(matchesSearchQuery(searchNote, "1,2")).toBe(false);
  });
});

describe("normalizeDenominationFilterValue", () => {
  test("adds the thousands separators the stored values carry", () => {
    expect.hasAssertions();
    expect(normalizeDenominationFilterValue("2300")).toBe("2,300");
    expect(normalizeDenominationFilterValue("1234567.50")).toBe("1,234,567.50");
    expect(normalizeDenominationFilterValue(" 1000 ")).toBe("1,000");
  });

  test("leaves values it cannot normalise alone", () => {
    expect.hasAssertions();
    expect(normalizeDenominationFilterValue("$5")).toBe("$5");
    expect(normalizeDenominationFilterValue("")).toBe("");
    expect(normalizeDenominationFilterValue()).toBe("");
  });
});
