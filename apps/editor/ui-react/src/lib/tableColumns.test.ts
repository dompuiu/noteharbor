import { describe, expect, test } from "vitest";
import type { TableColumn } from "../types/domain";
import { makeNote } from "../test/fixtures";
import {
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
  tableColumns,
  tableColumnWidths,
  validSortKeys,
} from "./tableColumns";

function column(key: string): TableColumn {
  const found = getTableColumn(key);

  if (!found) {
    throw new Error(`Missing column ${key}`);
  }

  return found;
}

describe("table column model", () => {
  test("describes every column once, in render order", () => {
    expect(tableColumns.map((column) => column.key)).toEqual([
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
    expect(tableColumns.map((column) => column.label)).toEqual([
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
    expect(new Set(tableColumns.map((column) => column.key)).size).toBe(
      tableColumns.length,
    );
    expect(
      tableColumns.filter((column) => "pin" in column && column.pin === "end").map((c) => c.key),
    ).toEqual(["actions"]);
  });

  test("keeps today's filter columns and their match modes", () => {
    expect(filterColumnKeys).toEqual([
      "catalog_number",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);

    expect(column("catalog_number")).toMatchObject({
      matchMode: "catalogPrefix",
      multiple: true,
      normalize: null,
      isTags: false,
    });
    expect(column("denomination")).toMatchObject({
      matchMode: "includes",
      multiple: true,
      normalize: normalizeDenominationFilterValue,
      isTags: false,
    });
    expect(column("issue_date").multiple).toBe(true);
    expect(column("grade").multiple).toBe(true);
    expect(column("grading_company")).toMatchObject({
      matchMode: "includes",
      multiple: false,
      normalize: null,
      isTags: false,
    });
    expect(column("serial")).toMatchObject({
      matchMode: "includes",
      multiple: false,
      normalize: null,
      isTags: false,
    });
    expect(column("tags").isTags).toBe(true);

    for (const key of ["reorder", "selection", "id", "thumbnail", "actions"]) {
      expect(column(key)).toMatchObject({
        filterable: false,
        matchMode: null,
        slideshowFilter: false,
      });
    }
  });

  test("sorts by the display-order id plus the data columns", () => {
    expect(sortableColumnKeys).toEqual([
      "id",
      "catalog_number",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);
    expect(validSortKeys.has("id")).toBe(true);
    expect(validSortKeys.has("thumbnail")).toBe(false);
    expect(validSortKeys.has("reorder")).toBe(false);
    expect(column("id").kind).toBe("order");
    expect(defaultSortKey).toBe("id");
  });

  test("shares the slideshow filter parameters with the filter columns", () => {
    expect(slideshowFilterKeys).toEqual(filterColumnKeys);
    for (const key of slideshowFilterKeys) {
      expect(column(key).slideshowFilter).toBe(true);
    }
  });

  test("derives the picker's choices from hideable metadata", () => {
    expect(hideableColumns).toEqual(
      tableColumns.filter((column) => column.hideable),
    );
    expect(hideableColumnKeys).toEqual([
      "id",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);
    // The permanent catalog column is data but not a choice; the one-column
    // floor applies to the field columns the collector can hide.
    expect(hideableDataColumns.map((column) => column.key)).toEqual([
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);
  });

  test("keeps the control columns at their compact, content-sized widths", () => {
    expect(column("reorder")).toMatchObject({ width: 24 });
    expect(column("id")).toMatchObject({ width: 48 });
    expect(column("thumbnail")).toMatchObject({ width: 68 });
  });

  // The actions header has no visible label, so the column only has to fit
  // the 30px row menu button plus the compact 8px of cell padding.
  test("sizes the actions column for the row menu button", () => {
    expect(column("actions").width).toBe(54);
  });

  test("gives every data column a positive flex weight", () => {
    for (const column of tableColumns.filter(
      (entry) => entry.kind === "data",
    )) {
      expect(typeof column.width).toBe("number");
      expect(column.width).toBeGreaterThan(0);
    }
  });

  test("marks which columns pin and which stay permanent", () => {
    expect(
      tableColumns.filter((column) => column.sticky).map((column) => column.key),
    ).toEqual([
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
    ).toEqual([
      "reorder",
      "selection",
      "thumbnail",
      "catalog_number",
      "actions",
    ]);
  });
});

describe("tableColumnWidths", () => {
  test("keeps control columns exact and scales data columns by weight", () => {
    const widths = tableColumnWidths(tableColumns, 1600, 14);
    const available = 1600 - 14 - (24 + 44 + 48 + 68 + 54);
    const weightTotal = 116 + 200 + 110 + 96 + 110 + 132 + 180;

    expect(widths).toMatchObject({
      reorder: 24,
      selection: 44,
      id: 48,
      thumbnail: 68,
      actions: 54,
    });
    expect(widths.catalog_number).toBeCloseTo(
      (available * 116) / weightTotal,
    );
    expect(widths.denomination).toBeCloseTo((available * 200) / weightTotal);
    expect(widths.tags).toBeCloseTo((available * 180) / weightTotal);
    // The row's primary label earns the largest share, so the wide value sits
    // where the eye lands first instead of in the narrowest data column.
    expect(widths.denomination).toBeGreaterThan(widths.tags);
    expect(widths.denomination).toBeGreaterThan(widths.serial);

    const total = tableColumns.reduce(
      (sum, column) => sum + widths[column.key],
      0,
    );
    expect(total).toBeCloseTo(1600 - 14);
  });

  test("shrinks the data columns but not the control columns on a narrow table", () => {
    const wide = tableColumnWidths(tableColumns, 1600, 14);
    const narrow = tableColumnWidths(tableColumns, 1200, 14);

    expect(narrow.id).toBe(wide.id);
    expect(narrow.thumbnail).toBe(wide.thumbnail);
    expect(narrow.denomination).toBeLessThan(wide.denomination);
  });

  test("gives a hidden column's share to the remaining data columns", () => {
    const withoutTags = tableColumns.filter(
      (column) => column.key !== "tags",
    );
    const withTags = tableColumnWidths(tableColumns, 1600, 14);
    const widths = tableColumnWidths(withoutTags, 1600, 14);

    expect(widths.tags).toBeUndefined();
    expect(widths.serial).toBeGreaterThan(withTags.serial);
    expect(widths.id).toBe(48);
  });
});

describe("stickyOffsets", () => {
  test("accumulates the declared widths of the pinned columns in table order", () => {
    expect(stickyOffsets()).toEqual({
      reorder: 0,
      selection: 24,
      id: 68,
      thumbnail: 116,
      catalog_number: 184,
    });
  });

  test("skips a scrolling column between pinned columns, so the offsets leave no gap", () => {
    const interleaved = [
      { key: "first", sticky: true, width: 10 },
      { key: "middle", sticky: false, width: 20 },
      { key: "last", sticky: true, width: 30 },
    ];

    expect(stickyOffsets(interleaved)).toEqual({ first: 0, last: 10 });
  });

  test("leaves no gap when a middle pinned column is hidden", () => {
    const withoutThumbnail = tableColumns.filter(
      (column) => column.key !== "thumbnail",
    );
    const offsets = stickyOffsets(withoutThumbnail);

    expect(offsets).toEqual({
      reorder: 0,
      selection: 24,
      id: 68,
      catalog_number: 68 + 48,
    });
  });

  test("gives no offset to scrolling columns", () => {
    const offsets = stickyOffsets();

    expect(offsets.denomination).toBeUndefined();
    expect(offsets.serial).toBeUndefined();
  });

  test("uses rendered widths when the pinned columns flex", () => {
    const offsets = stickyOffsets(tableColumns, {
      selection: 50,
      thumbnail: 60,
    });

    expect(offsets).toEqual({
      reorder: 0,
      selection: 24,
      id: 24 + 50,
      thumbnail: 24 + 50 + 48,
      catalog_number: 24 + 50 + 48 + 60,
    });
  });
});

describe("lastStickyKey", () => {
  test("marks the right-most pinned column as the end of the block", () => {
    expect(lastStickyKey(tableColumns)).toBe("catalog_number");
  });

  test("moves the end marker when the right-most pinned column is hidden", () => {
    const withoutCatalog = tableColumns.filter(
      (column) => column.key !== "catalog_number",
    );

    expect(lastStickyKey(withoutCatalog)).toBe("thumbnail");
  });

  test("has no end marker when nothing pins", () => {
    expect(lastStickyKey([])).toBeNull();
  });
});

describe("stickyRightOffsets", () => {
  test("pins the row actions to the right edge", () => {
    expect(stickyRightOffsets()).toEqual({ actions: 0 });
  });

  test("stacks end-pinned columns from the right", () => {
    const columns = [
      { key: "actions", pin: "end" as const, width: 54 },
      { key: "trailing", pin: "end" as const, width: 20 },
    ];

    expect(stickyRightOffsets(columns)).toEqual({ actions: 20, trailing: 0 });
  });

  test("ignores left-pinned and scrolling columns", () => {
    const offsets = stickyRightOffsets(tableColumns);

    expect(offsets.reorder).toBeUndefined();
    expect(offsets.selection).toBeUndefined();
    expect(offsets.tags).toBeUndefined();
  });

  test("uses rendered widths when the end pin flexes", () => {
    expect(stickyRightOffsets(tableColumns, { actions: 44 })).toEqual({
      actions: 0,
    });
  });
});

describe("firstPinnedEndKey", () => {
  test("marks the left edge of the right-pinned block", () => {
    expect(firstPinnedEndKey(tableColumns)).toBe("actions");
  });

  test("has no right-pinned edge when nothing pins to the end", () => {
    expect(
      firstPinnedEndKey(
        tableColumns.filter(
          (column) => "pin" in column && column.pin !== "end",
        ),
      ),
    ).toBeNull();
  });
});

describe("matchesSearchQuery", () => {
  const searchNote = makeNote({
    id: 7,
    display_order: 7,
    serial: "SER-9001",
    catalog_number: "Fr. 2300",
    denomination: "Two Dollars",
    grading_company: "PMG",
    grade: "65 EPQ",
    issue_date: "1917",
    tags: [{ id: 1, name: "star note" }, { id: 2, name: "large size" }],
  });

  test("searches every data column and tag names", () => {
    expect(searchColumnKeys).toEqual([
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
    expect(matchesSearchQuery(searchNote, "fr. 2300")).toBe(true);
    expect(matchesSearchQuery(searchNote, "2300")).toBe(true);
    expect(matchesSearchQuery(searchNote, "  2300  ")).toBe(true);
  });

  test("rejects a note that matches none of the fields", () => {
    expect(matchesSearchQuery(searchNote, "silver certificate")).toBe(false);
  });

  test("normalises the denomination so 1000 finds a stored $1,000", () => {
    const note = { ...searchNote, denomination: "$1,000" };

    expect(matchesSearchQuery(note, "1000")).toBe(true);
    expect(matchesSearchQuery(note, "1,000")).toBe(true);
    expect(matchesSearchQuery(note, "$1,000")).toBe(true);
    expect(matchesSearchQuery(note, "1000.50")).toBe(false);
  });

  test("an empty query keeps every note", () => {
    expect(matchesSearchQuery(searchNote, "")).toBe(true);
    expect(matchesSearchQuery(searchNote, "   ")).toBe(true);
    expect(matchesSearchQuery(searchNote, null)).toBe(true);
  });

  test("matches tag names without matching tag ids", () => {
    expect(matchesSearchQuery(searchNote, "star")).toBe(true);
    expect(matchesSearchQuery(searchNote, "large size")).toBe(true);
    expect(matchesSearchQuery(searchNote, "1,2")).toBe(false);
  });
});

describe("normalizeDenominationFilterValue", () => {
  test("adds the thousands separators the stored values carry", () => {
    expect(normalizeDenominationFilterValue("2300")).toBe("2,300");
    expect(normalizeDenominationFilterValue("1234567.50")).toBe(
      "1,234,567.50",
    );
    expect(normalizeDenominationFilterValue(" 1000 ")).toBe("1,000");
  });

  test("leaves values it cannot normalise alone", () => {
    expect(normalizeDenominationFilterValue("$5")).toBe("$5");
    expect(normalizeDenominationFilterValue("")).toBe("");
    expect(normalizeDenominationFilterValue(null)).toBe("");
  });
});
