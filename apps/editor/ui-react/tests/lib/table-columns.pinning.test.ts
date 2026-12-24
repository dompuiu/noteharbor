import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import tableColumnsModule from "../../src/lib/table-columns";

const {
    firstPinnedEndKey,
    lastStickyKey,
    stickyOffsets,
    stickyRightOffsets,
    tableColumns,
  } = tableColumnsModule,
  REORDER_COLUMN_WIDTH = 24,
  SELECTION_COLUMN_WIDTH = 44,
  ID_COLUMN_WIDTH = 48,
  RENDERED_SELECTION_WIDTH = 50,
  RENDERED_THUMBNAIL_WIDTH = 60,
  hasNonEndPin = function hasNonEndPin(
    column: DomainTypes.TableColumn,
  ): boolean {
    return column.pin !== undefined && column.pin !== "end";
  },
  renderedWidthOffsets = function renderedWidthOffsets(): ReturnType<
    typeof stickyOffsets
  > {
    return stickyOffsets(tableColumns, {
      selection: RENDERED_SELECTION_WIDTH,
      thumbnail: RENDERED_THUMBNAIL_WIDTH,
    });
  },
  registerStickyWidthAccumulationTest =
    function registerStickyWidthAccumulationTest(): void {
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
    },
  registerInterleavedColumnsTest =
    function registerInterleavedColumnsTest(): void {
      test("skips a scrolling column between pinned columns, so the offsets leave no gap", () => {
        expect.hasAssertions();

        const interleaved = [
          { key: "first", sticky: true, width: 10 },
          { key: "middle", sticky: false, width: 20 },
          { key: "last", sticky: true, width: 30 },
        ];

        expect(stickyOffsets(interleaved)).toStrictEqual({
          first: 0,
          last: 10,
        });
      });
    },
  registerHiddenMiddleColumnTest =
    function registerHiddenMiddleColumnTest(): void {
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
    },
  registerScrollingColumnTest = function registerScrollingColumnTest(): void {
    test("gives no offset to scrolling columns", () => {
      expect.hasAssertions();

      const offsets = stickyOffsets();

      expect(offsets.denomination).toBeUndefined();
      expect(offsets.serial).toBeUndefined();
    });
  },
  registerRenderedWidthsTest = function registerRenderedWidthsTest(): void {
    test("uses rendered widths when the pinned columns flex", () => {
      expect.hasAssertions();

      expect(renderedWidthOffsets()).toStrictEqual({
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
  },
  registerLastStickyKeyTests = function registerLastStickyKeyTests(): void {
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
  },
  registerEmptyStickyKeyTest = function registerEmptyStickyKeyTest(): void {
    test("has no end marker when nothing pins", () => {
      expect.hasAssertions();
      expect(lastStickyKey([])).toBeUndefined();
    });
  },
  registerRightEdgeTest = function registerRightEdgeTest(): void {
    test("pins the row actions to the right edge", () => {
      expect.hasAssertions();
      expect(stickyRightOffsets()).toStrictEqual({ actions: 0 });
    });
  },
  registerStackedEndPinsTest = function registerStackedEndPinsTest(): void {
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
  },
  registerIgnoredRightColumnsTest =
    function registerIgnoredRightColumnsTest(): void {
      test("ignores left-pinned and scrolling columns", () => {
        expect.hasAssertions();

        const offsets = stickyRightOffsets(tableColumns);

        expect(offsets.reorder).toBeUndefined();
        expect(offsets.selection).toBeUndefined();
        expect(offsets.tags).toBeUndefined();
      });

      test("uses rendered widths when the end pin flexes", () => {
        expect.hasAssertions();
        expect(stickyRightOffsets(tableColumns, { actions: 44 })).toStrictEqual(
          {
            actions: 0,
          },
        );
      });
    };

describe("stickyOffsets", () => {
  registerStickyWidthAccumulationTest();
  registerInterleavedColumnsTest();
  registerHiddenMiddleColumnTest();
  registerScrollingColumnTest();
  registerRenderedWidthsTest();
});

describe("lastStickyKey", () => {
  registerLastStickyKeyTests();
  registerEmptyStickyKeyTest();
});

describe("stickyRightOffsets", () => {
  registerRightEdgeTest();
  registerStackedEndPinsTest();
  registerIgnoredRightColumnsTest();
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
