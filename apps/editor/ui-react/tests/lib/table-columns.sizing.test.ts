import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import tableColumnsModule from "../../src/lib/table-columns";

const { getTableColumn, tableColumnWidths, tableColumns } = tableColumnsModule,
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
  column = function column(key: string): DomainTypes.TableColumn {
    const found = getTableColumn(key);

    if (!found) {
      throw new Error(`Missing column ${key}`);
    }

    return found;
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
