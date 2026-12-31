import { describe, expect, test } from "vitest";
import showcaseGridLayoutModule from "../../src/lib/showcase-grid-layout";
import showcaseGridMetricsModule from "../../src/lib/showcase-grid-metrics";

const {
    buildGridWindow,
    buildRowStarts,
    computeRowWindow,
    initialGridWindow,
    isSameGridWindow,
  } = showcaseGridLayoutModule,
  {
    DEFAULT_COLUMNS,
    DEFAULT_GAP,
    DEFAULT_ROW_HEIGHT,
    VIRTUALIZE_THRESHOLD,
    countGridRows,
    overscanFor,
    parseCssPixels,
    parseGridColumnCount,
  } = showcaseGridMetricsModule,
  ITEM_COUNT = 500,
  LARGE_ITEM_COUNT = 200,
  SMALL_ITEM_COUNT = 100,
  OTHER_ITEM_COUNT = 200,
  COLUMNS = 4,
  ROW_HEIGHT = 100,
  GAP = 10,
  MEASURED_ROW_HEIGHT = 120,
  SCROLLED_BOTTOM = 350,
  SCROLLED_TOP = 200,
  SCROLLED_START_ROW = 1,
  SCROLLED_END_ROW = 4,
  SCROLLED_START_INDEX = 4,
  SCROLLED_END_INDEX = 16,
  SCROLLED_TOP_SPACER = 100,
  FORCED_ROW = 10,
  FORCED_START_INDEX = 40,
  FORCED_END_INDEX = 44,
  EMPTY_BOTTOM = -30,
  EMPTY_TOP = -100,
  LAYOUT_COLUMNS = 2,
  LAYOUT_ITEM_COUNT = 5,
  LAYOUT_SECOND_HEIGHT = 150,
  LAYOUT_ROW_COUNT = 3,
  LAYOUT_BOTTOM = 300,
  LAYOUT_TOP = 100,
  PIXEL_VALUE = 12,
  PIXEL_LOOSE = 1.5,
  PIXEL_FALLBACK = 9,
  ROW_ITEM_COUNT = 10,
  OVERSCAN_ROWS = 2,
  ROWS_THREE = 3,
  ROW_START_SECOND = 110,
  ROW_START_THIRD = 270,
  ROW_START_FOURTH = 380,
  FOUR_COLUMNS = 4,
  THREE_COLUMNS = 3,
  EMPTY_HEIGHTS = new Map<number, number>(),
  BASE_WINDOW_OPTIONS = {
    columns: COLUMNS,
    defaultHeight: ROW_HEIGHT,
    forcedRow: undefined,
    gap: GAP,
    heights: EMPTY_HEIGHTS,
    itemCount: LARGE_ITEM_COUNT,
    overscanPx: 0,
  },
  makeRowLayout = function makeRowLayout(): ReturnType<typeof buildRowStarts> {
    return buildRowStarts({
      columns: LAYOUT_COLUMNS,
      defaultHeight: ROW_HEIGHT,
      gap: GAP,
      heights: new Map([[1, LAYOUT_SECOND_HEIGHT]]),
      itemCount: LAYOUT_ITEM_COUNT,
    });
  },
  makeRowWindow = function makeRowWindow(
    layout: Readonly<ReturnType<typeof buildRowStarts>>,
  ): ReturnType<typeof computeRowWindow> {
    return computeRowWindow({
      gap: GAP,
      overscanPx: 0,
      rowCount: layout.rowCount,
      starts: layout.starts,
      viewportBottom: LAYOUT_BOTTOM,
      viewportTop: LAYOUT_TOP,
    });
  },
  expectInitialWindow = function expectInitialWindow(): void {
    const window = initialGridWindow(ITEM_COUNT);

    expect(window).toMatchObject({
      columns: DEFAULT_COLUMNS,
      startIndex: 0,
      startRow: 0,
      topSpacerHeight: 0,
    });
    expect(window.endIndex).toBeGreaterThan(0);
    expect(window.endIndex).toBeLessThan(ITEM_COUNT);
    expect(window.bottomSpacerHeight).toBeGreaterThan(0);
  },
  expectScrolledWindow = function expectScrolledWindow(): void {
    const window = buildGridWindow({
      ...BASE_WINDOW_OPTIONS,
      heights: new Map([[1, MEASURED_ROW_HEIGHT]]),
      viewportBottom: SCROLLED_BOTTOM,
      viewportTop: SCROLLED_TOP,
    });

    expect(window).toMatchObject({
      endIndex: SCROLLED_END_INDEX,
      endRow: SCROLLED_END_ROW,
      startIndex: SCROLLED_START_INDEX,
      startRow: SCROLLED_START_ROW,
      topSpacerHeight: SCROLLED_TOP_SPACER,
    });
    expect(window.bottomSpacerHeight).toBeGreaterThan(0);
  },
  expectForcedWindow = function expectForcedWindow(): void {
    const window = buildGridWindow({
      ...BASE_WINDOW_OPTIONS,
      forcedRow: FORCED_ROW,
      viewportBottom: EMPTY_BOTTOM,
      viewportTop: EMPTY_TOP,
    });

    expect(window).toMatchObject({
      endIndex: FORCED_END_INDEX,
      endRow: FORCED_ROW + 1,
      startIndex: FORCED_START_INDEX,
      startRow: FORCED_ROW,
    });
  },
  expectEqualWindows = function expectEqualWindows(): void {
    const left = initialGridWindow(SMALL_ITEM_COUNT),
      right = initialGridWindow(SMALL_ITEM_COUNT),
      other = initialGridWindow(OTHER_ITEM_COUNT);

    expect(isSameGridWindow(left, right)).toBe(true);
    expect(isSameGridWindow(left, other)).toBe(false);
    expect(isSameGridWindow(undefined, right)).toBe(false);
  },
  expectRowStarts = function expectRowStarts(): void {
    const layout = makeRowLayout();

    expect(layout.rowCount).toBe(LAYOUT_ROW_COUNT);
    expect(layout.starts).toStrictEqual([
      0,
      ROW_START_SECOND,
      ROW_START_THIRD,
      ROW_START_FOURTH,
    ]);
  },
  expectRowWindow = function expectRowWindow(): void {
    const range = makeRowWindow(makeRowLayout());

    expect(range).toMatchObject({
      endRow: LAYOUT_ROW_COUNT,
      startRow: 0,
    });
  },
  expectColumnParsing = function expectColumnParsing(): void {
    expect(parseGridColumnCount("repeat(4, minmax(0, 1fr))")).toBe(
      FOUR_COLUMNS,
    );
    expect(parseGridColumnCount("200px 300px 400px")).toBe(THREE_COLUMNS);
    expect(parseGridColumnCount("repeat(auto-fill, minmax(200px, 1fr))")).toBe(
      0,
    );
    expect(parseGridColumnCount("none")).toBe(0);
    expect(parseGridColumnCount("")).toBe(0);
  },
  expectPixelParsing = function expectPixelParsing(): void {
    expect(parseCssPixels("12px", PIXEL_FALLBACK)).toBe(PIXEL_VALUE);
    expect(parseCssPixels("1.5", PIXEL_FALLBACK)).toBe(PIXEL_LOOSE);
    expect(parseCssPixels("wide", PIXEL_FALLBACK)).toBe(PIXEL_FALLBACK);
    expect(parseCssPixels("", PIXEL_FALLBACK)).toBe(PIXEL_FALLBACK);
  },
  expectRowCountParsing = function expectRowCountParsing(): void {
    expect(countGridRows(ROW_ITEM_COUNT, COLUMNS)).toBe(ROWS_THREE);
    expect(countGridRows(ROW_ITEM_COUNT, 0)).toBe(0);
    expect(countGridRows(0, COLUMNS)).toBe(0);
  },
  expectConstants = function expectConstants(): void {
    expect(overscanFor(ROW_HEIGHT, GAP)).toBe(
      OVERSCAN_ROWS * (ROW_HEIGHT + GAP),
    );
    expect(VIRTUALIZE_THRESHOLD).toBeGreaterThan(0);
    expect(DEFAULT_GAP).toBeGreaterThan(0);
    expect(DEFAULT_ROW_HEIGHT).toBeGreaterThan(0);
  };

describe("showcase grid layout", () => {
  test("starts with a bounded window for a large grid", () => {
    expect.hasAssertions();

    expectInitialWindow();
  });

  test("computes scrolled windows and spacer heights from measured rows", () => {
    expect.hasAssertions();

    expectScrolledWindow();
  });
});

describe("showcase grid layout part 2", () => {
  test("keeps a forced row in the window", () => {
    expect.hasAssertions();

    expectForcedWindow();
  });

  test("compares windows and builds row starts", () => {
    expect.hasAssertions();

    expectEqualWindows();
    expectRowStarts();
    expectRowWindow();
  });
});

describe("showcase grid metrics", () => {
  test("parses CSS columns, pixels, rows and overscan", () => {
    expect.hasAssertions();

    expectColumnParsing();
    expectPixelParsing();
    expectRowCountParsing();
    expectConstants();
  });
});
