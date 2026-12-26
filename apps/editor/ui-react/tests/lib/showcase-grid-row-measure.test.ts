import { describe, expect, test } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import showcaseGridRowMeasureModule from "../../src/lib/showcase-grid-row-measure";

interface CellHeights {
  readonly heights: readonly number[];
}

interface HeightMap {
  readonly get: (row: number) => number | undefined;
  readonly set: (row: number, height: number) => unknown;
}

const { measureRowHeights } = showcaseGridRowMeasureModule,
  CELL_HEIGHT_DEFAULT = 100,
  FIRST_COLUMN_HEIGHT = 140,
  SECOND_COLUMN_SHORT = 90,
  SECOND_COLUMN_HEIGHT = 120,
  CACHED_ROW_HEIGHT = 999,
  GRID_WIDTH = 800,
  COLUMNS = 2,
  makeRect = function makeRect(height: number): LockedDOMRect {
    return {
      bottom: height,
      height,
      left: 0,
      right: GRID_WIDTH,
      toJSON: () => ({}),
      top: 0,
      width: GRID_WIDTH,
      x: 0,
      y: 0,
    };
  },
  makeGrid = function makeGrid(
    values: Readonly<CellHeights>,
  ): LockedHTMLElement {
    const grid = document.createElement("div");
    for (const height of values.heights) {
      const cell = document.createElement("div");
      cell.setAttribute("class", "showcase-reorder-cell");
      Reflect.set(cell, "getBoundingClientRect", () => makeRect(height));
      grid.append(cell);
    }
    document.body.append(grid);
    return domTypeGuards.requireHTMLElement(grid);
  },
  measureGrid = function measureGrid(
    grid: LockedHTMLElement,
    heights: HeightMap,
    isOnlyMissing: boolean,
  ): void {
    measureRowHeights({
      columns: COLUMNS,
      grid,
      heights,
      onlyMissing: isOnlyMissing,
      startIndex: 0,
    });
  },
  expectMixedRowHeights = function expectMixedRowHeights(): void {
    const grid = makeGrid({
        heights: [
          CELL_HEIGHT_DEFAULT,
          FIRST_COLUMN_HEIGHT,
          SECOND_COLUMN_SHORT,
          SECOND_COLUMN_HEIGHT,
        ],
      }),
      heights = new Map<number, number>();

    measureGrid(grid, heights, false);

    expect(heights.get(0)).toBe(FIRST_COLUMN_HEIGHT);
    expect(heights.get(1)).toBe(SECOND_COLUMN_HEIGHT);

    grid.remove();
  },
  expectMissingOnlySkipsCached = function expectMissingOnlySkipsCached(): void {
    const grid = makeGrid({
        heights: [
          CELL_HEIGHT_DEFAULT,
          FIRST_COLUMN_HEIGHT,
          SECOND_COLUMN_HEIGHT,
        ],
      }),
      heights = new Map<number, number>([[0, CACHED_ROW_HEIGHT]]);

    measureGrid(grid, heights, true);

    expect(heights.get(0)).toBe(CACHED_ROW_HEIGHT);
    expect(heights.get(1)).toBe(SECOND_COLUMN_HEIGHT);

    grid.remove();
  };

describe("showcase grid row measurements", () => {
  test("takes the tallest cell in a row", () => {
    expect.hasAssertions();

    expectMixedRowHeights();
  });

  test("leaves cached rows alone when only missing rows are measured", () => {
    expect.hasAssertions();

    expectMissingOnlySkipsCached();
  });
});
