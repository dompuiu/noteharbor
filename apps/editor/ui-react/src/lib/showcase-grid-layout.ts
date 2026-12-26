// Pure row geometry for the virtualized Showcase grid. The grid keeps its CSS
// Grid layout, so measurements come from the browser; this module only turns
// Row heights into start offsets, spacer heights, and the visible row range.
// Keeping the math here lets the hook stay about DOM measurement and focus.

import type ShowcaseGridLayoutTypes from "./showcase-grid-layout-types";
import showcaseGridMetricsModule from "./showcase-grid-metrics";

type HeightLookup = ShowcaseGridLayoutTypes["HeightLookup"];
type RowStartOptions = ShowcaseGridLayoutTypes["RowStartOptions"];
type RowStartLayout = ShowcaseGridLayoutTypes["RowStartLayout"];
type RowWindowOptions = ShowcaseGridLayoutTypes["RowWindowOptions"];
type RowWindow = ShowcaseGridLayoutTypes["RowWindow"];
type RowRange = ShowcaseGridLayoutTypes["RowRange"];
type RowContext = ShowcaseGridLayoutTypes["RowContext"];
type ForcedRowOptions = ShowcaseGridLayoutTypes["ForcedRowOptions"];
type WindowBuildOptions = ShowcaseGridLayoutTypes["WindowBuildOptions"];
type WindowState = ShowcaseGridLayoutTypes["WindowState"];

const {
    DEFAULT_COLUMNS,
    DEFAULT_GAP,
    DEFAULT_ROW_HEIGHT,
    INITIAL_RENDER_ROWS,
    countGridRows,
    overscanFor,
  } = showcaseGridMetricsModule,
  rowHeightFor = function rowHeightFor(
    heights: Readonly<HeightLookup>,
    defaultHeight: number,
    row: number,
  ): number {
    return heights.get(row) ?? defaultHeight;
  },
  buildRowStarts = function buildRowStarts(
    options: Readonly<RowStartOptions>,
  ): RowStartLayout {
    const rowCount = countGridRows(options.itemCount, options.columns),
      starts: number[] = [0];

    for (let row = 0; row < rowCount; row += 1) {
      const height = rowHeightFor(options.heights, options.defaultHeight, row);
      starts.push(starts[row] + height + options.gap);
    }
    return { rowCount, starts };
  },
  rowBottomFor = function rowBottomFor(
    starts: readonly number[],
    gap: number,
    row: number,
  ): number {
    return starts[row + 1] - gap;
  },
  isRowVisible = function isRowVisible(
    options: Readonly<RowWindowOptions>,
    row: number,
  ): boolean {
    return (
      options.starts[row] <= options.viewportBottom &&
      rowBottomFor(options.starts, options.gap, row) >= options.viewportTop
    );
  },
  nextRowRange = function nextRowRange(
    range: Readonly<RowRange>,
    row: number,
    isVisible: boolean,
  ): RowRange {
    if (!isVisible) {
      return range;
    }
    if (range.startRow === -1) {
      return { endRow: row + 1, startRow: row };
    }
    return { endRow: row + 1, startRow: range.startRow };
  },
  resolveRowRange = function resolveRowRange(
    options: Readonly<RowWindowOptions>,
  ): RowRange {
    let range: RowRange = { endRow: 0, startRow: -1 };
    for (let row = 0; row < options.rowCount; row += 1) {
      range = nextRowRange(range, row, isRowVisible(options, row));
    }
    if (range.startRow === -1) {
      return { endRow: 0, startRow: 0 };
    }
    return range;
  },
  topSpacerFor = function topSpacerFor(
    startRow: number,
    context: Readonly<RowContext>,
  ): number {
    if (startRow > 0) {
      return context.starts[startRow] - context.gap;
    }
    return 0;
  },
  bottomSpacerFor = function bottomSpacerFor(
    endRow: number,
    context: Readonly<RowContext>,
  ): number {
    if (endRow < context.rowCount) {
      return (
        context.starts[context.rowCount] - context.starts[endRow] - context.gap
      );
    }
    return 0;
  },
  rangeWithSpacers = function rangeWithSpacers(
    range: Readonly<RowRange>,
    context: Readonly<RowContext>,
  ): RowWindow {
    return {
      bottomSpacerHeight: bottomSpacerFor(range.endRow, context),
      endRow: range.endRow,
      startRow: range.startRow,
      topSpacerHeight: topSpacerFor(range.startRow, context),
    };
  },
  computeRowWindow = function computeRowWindow(
    options: Readonly<RowWindowOptions>,
  ): RowWindow {
    const range = resolveRowRange({
      gap: options.gap,
      overscanPx: options.overscanPx,
      rowCount: options.rowCount,
      starts: options.starts,
      viewportBottom: options.viewportBottom + options.overscanPx,
      viewportTop: options.viewportTop - options.overscanPx,
    });
    return rangeWithSpacers(range, {
      gap: options.gap,
      rowCount: options.rowCount,
      starts: options.starts,
    });
  },
  extendRange = function extendRange(
    range: Readonly<RowRange>,
    forcedRow: number,
    rowCount: number,
  ): RowRange {
    if (forcedRow < 0 || forcedRow >= rowCount) {
      return range;
    }
    if (range.endRow <= range.startRow) {
      return { endRow: forcedRow + 1, startRow: forcedRow };
    }
    return {
      endRow: Math.max(range.endRow, forcedRow + 1),
      startRow: Math.min(range.startRow, forcedRow),
    };
  },
  includeForcedRow = function includeForcedRow(
    options: Readonly<ForcedRowOptions>,
  ): RowWindow {
    if (options.forcedRow === undefined) {
      return options.windowRange;
    }
    const range = extendRange(
        options.windowRange,
        options.forcedRow,
        options.rowCount,
      ),
      context: RowContext = {
        gap: options.gap,
        rowCount: options.rowCount,
        starts: options.starts,
      };
    return rangeWithSpacers(range, context);
  },
  buildWindowState = function buildWindowState(
    options: Readonly<WindowBuildOptions>,
    windowRange: Readonly<RowWindow>,
  ): WindowState {
    return {
      bottomSpacerHeight: windowRange.bottomSpacerHeight,
      columns: options.columns,
      endIndex: Math.min(
        options.itemCount,
        windowRange.endRow * options.columns,
      ),
      endRow: windowRange.endRow,
      gap: options.gap,
      startIndex: windowRange.startRow * options.columns,
      startRow: windowRange.startRow,
      topSpacerHeight: windowRange.topSpacerHeight,
    };
  },
  resolveWindowRange = function resolveWindowRange(
    options: Readonly<WindowBuildOptions>,
    layout: Readonly<RowStartLayout>,
  ): RowWindow {
    const baseWindow = computeRowWindow({
      gap: options.gap,
      overscanPx: options.overscanPx,
      rowCount: layout.rowCount,
      starts: layout.starts,
      viewportBottom: options.viewportBottom,
      viewportTop: options.viewportTop,
    });
    return includeForcedRow({
      forcedRow: options.forcedRow,
      gap: options.gap,
      rowCount: layout.rowCount,
      starts: layout.starts,
      windowRange: baseWindow,
    });
  },
  buildGridWindow = function buildGridWindow(
    options: Readonly<WindowBuildOptions>,
  ): WindowState {
    const layout = buildRowStarts(options),
      windowRange = resolveWindowRange(options, layout);
    return buildWindowState(options, windowRange);
  },
  isSameGridWindow = function isSameGridWindow(
    left: WindowState | undefined,
    right: WindowState,
  ): boolean {
    if (!left) {
      return false;
    }
    return (
      left.bottomSpacerHeight === right.bottomSpacerHeight &&
      left.columns === right.columns &&
      left.endIndex === right.endIndex &&
      left.endRow === right.endRow &&
      left.gap === right.gap &&
      left.startIndex === right.startIndex &&
      left.startRow === right.startRow &&
      left.topSpacerHeight === right.topSpacerHeight
    );
  },
  initialGridWindow = function initialGridWindow(
    itemCount: number,
  ): WindowState {
    return buildGridWindow({
      columns: DEFAULT_COLUMNS,
      defaultHeight: DEFAULT_ROW_HEIGHT,
      forcedRow: undefined,
      gap: DEFAULT_GAP,
      heights: new Map(),
      itemCount,
      overscanPx: overscanFor(DEFAULT_ROW_HEIGHT, DEFAULT_GAP),
      viewportBottom: INITIAL_RENDER_ROWS * (DEFAULT_ROW_HEIGHT + DEFAULT_GAP),
      viewportTop: 0,
    });
  },
  showcaseGridLayoutModule = {
    DEFAULT_COLUMNS,
    DEFAULT_GAP,
    DEFAULT_ROW_HEIGHT,
    INITIAL_RENDER_ROWS,
    buildGridWindow,
    buildRowStarts,
    computeRowWindow,
    includeForcedRow,
    initialGridWindow,
    isSameGridWindow,
    overscanFor,
  };

export default showcaseGridLayoutModule;
