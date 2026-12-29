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
    DEFAULT_COLUMNS: DEFAULT_COLUMNSSolid,
    DEFAULT_GAP: DEFAULT_GAPSolid,
    DEFAULT_ROW_HEIGHT: DEFAULT_ROW_HEIGHTSolid,
    INITIAL_RENDER_ROWS: INITIAL_RENDER_ROWSSolid,
    countGridRows: countGridRowsSolid,
    overscanFor: overscanForSolid,
  } = showcaseGridMetricsModule,
  rowHeightForSolid = function rowHeightForSolid(
    heightsSolid: Readonly<HeightLookup>,
    defaultHeightSolid: number,
    rowSolid: number,
  ): number {
    return heightsSolid.get(rowSolid) ?? defaultHeightSolid;
  },
  buildRowStartsSolid = function buildRowStartsSolid(
    optionsSolid: Readonly<RowStartOptions>,
  ): RowStartLayout {
    const rowCountSolid = countGridRowsSolid(
        optionsSolid.itemCount,
        optionsSolid.columns,
      ),
      startsSolid: number[] = [0];

    for (let rowSolid = 0; rowSolid < rowCountSolid; rowSolid += 1) {
      const heightSolid = rowHeightForSolid(
        optionsSolid.heights,
        optionsSolid.defaultHeight,
        rowSolid,
      );
      startsSolid.push(startsSolid[rowSolid] + heightSolid + optionsSolid.gap);
    }
    return { rowCount: rowCountSolid, starts: startsSolid };
  },
  rowBottomForSolid = function rowBottomForSolid(
    startsSolid: readonly number[],
    gapSolid: number,
    rowSolid: number,
  ): number {
    return startsSolid[rowSolid + 1] - gapSolid;
  },
  isRowVisibleSolid = function isRowVisibleSolid(
    optionsSolid: Readonly<RowWindowOptions>,
    rowSolid: number,
  ): boolean {
    return (
      optionsSolid.starts[rowSolid] <= optionsSolid.viewportBottom &&
      rowBottomForSolid(optionsSolid.starts, optionsSolid.gap, rowSolid) >=
        optionsSolid.viewportTop
    );
  },
  nextRowRangeSolid = function nextRowRangeSolid(
    rangeSolid: Readonly<RowRange>,
    rowSolid: number,
    isVisibleSolid: boolean,
  ): RowRange {
    if (!isVisibleSolid) {
      return rangeSolid;
    }
    if (rangeSolid.startRow === -1) {
      return { endRow: rowSolid + 1, startRow: rowSolid };
    }
    return { endRow: rowSolid + 1, startRow: rangeSolid.startRow };
  },
  resolveRowRangeSolid = function resolveRowRangeSolid(
    optionsSolid: Readonly<RowWindowOptions>,
  ): RowRange {
    let rangeSolid: RowRange = { endRow: 0, startRow: -1 };
    for (let rowSolid = 0; rowSolid < optionsSolid.rowCount; rowSolid += 1) {
      rangeSolid = nextRowRangeSolid(
        rangeSolid,
        rowSolid,
        isRowVisibleSolid(optionsSolid, rowSolid),
      );
    }
    if (rangeSolid.startRow === -1) {
      return { endRow: 0, startRow: 0 };
    }
    return rangeSolid;
  },
  topSpacerForSolid = function topSpacerForSolid(
    startRowSolid: number,
    contextSolid: Readonly<RowContext>,
  ): number {
    if (startRowSolid > 0) {
      return contextSolid.starts[startRowSolid] - contextSolid.gap;
    }
    return 0;
  },
  bottomSpacerForSolid = function bottomSpacerForSolid(
    endRowSolid: number,
    contextSolid: Readonly<RowContext>,
  ): number {
    if (endRowSolid < contextSolid.rowCount) {
      return (
        contextSolid.starts[contextSolid.rowCount] -
        contextSolid.starts[endRowSolid] -
        contextSolid.gap
      );
    }
    return 0;
  },
  rangeWithSpacersSolid = function rangeWithSpacersSolid(
    rangeSolid: Readonly<RowRange>,
    contextSolid: Readonly<RowContext>,
  ): RowWindow {
    return {
      bottomSpacerHeight: bottomSpacerForSolid(rangeSolid.endRow, contextSolid),
      endRow: rangeSolid.endRow,
      startRow: rangeSolid.startRow,
      topSpacerHeight: topSpacerForSolid(rangeSolid.startRow, contextSolid),
    };
  },
  computeRowWindowSolid = function computeRowWindowSolid(
    optionsSolid: Readonly<RowWindowOptions>,
  ): RowWindow {
    const rangeSolid = resolveRowRangeSolid({
      gap: optionsSolid.gap,
      overscanPx: optionsSolid.overscanPx,
      rowCount: optionsSolid.rowCount,
      starts: optionsSolid.starts,
      viewportBottom: optionsSolid.viewportBottom + optionsSolid.overscanPx,
      viewportTop: optionsSolid.viewportTop - optionsSolid.overscanPx,
    });
    return rangeWithSpacersSolid(rangeSolid, {
      gap: optionsSolid.gap,
      rowCount: optionsSolid.rowCount,
      starts: optionsSolid.starts,
    });
  },
  extendRangeSolid = function extendRangeSolid(
    rangeSolid: Readonly<RowRange>,
    forcedRowSolid: number,
    rowCountSolid: number,
  ): RowRange {
    if (forcedRowSolid < 0 || forcedRowSolid >= rowCountSolid) {
      return rangeSolid;
    }
    if (rangeSolid.endRow <= rangeSolid.startRow) {
      return { endRow: forcedRowSolid + 1, startRow: forcedRowSolid };
    }
    return {
      endRow: Math.max(rangeSolid.endRow, forcedRowSolid + 1),
      startRow: Math.min(rangeSolid.startRow, forcedRowSolid),
    };
  },
  includeForcedRowSolid = function includeForcedRowSolid(
    optionsSolid: Readonly<ForcedRowOptions>,
  ): RowWindow {
    if (optionsSolid.forcedRow === undefined) {
      return optionsSolid.windowRange;
    }
    const rangeSolid = extendRangeSolid(
        optionsSolid.windowRange,
        optionsSolid.forcedRow,
        optionsSolid.rowCount,
      ),
      contextSolid: RowContext = {
        gap: optionsSolid.gap,
        rowCount: optionsSolid.rowCount,
        starts: optionsSolid.starts,
      };
    return rangeWithSpacersSolid(rangeSolid, contextSolid);
  },
  buildWindowStateSolid = function buildWindowStateSolid(
    optionsSolid: Readonly<WindowBuildOptions>,
    windowRangeSolid: Readonly<RowWindow>,
  ): WindowState {
    return {
      bottomSpacerHeight: windowRangeSolid.bottomSpacerHeight,
      columns: optionsSolid.columns,
      endIndex: Math.min(
        optionsSolid.itemCount,
        windowRangeSolid.endRow * optionsSolid.columns,
      ),
      endRow: windowRangeSolid.endRow,
      gap: optionsSolid.gap,
      startIndex: windowRangeSolid.startRow * optionsSolid.columns,
      startRow: windowRangeSolid.startRow,
      topSpacerHeight: windowRangeSolid.topSpacerHeight,
    };
  },
  resolveWindowRangeSolid = function resolveWindowRangeSolid(
    optionsSolid: Readonly<WindowBuildOptions>,
    layoutSolid: Readonly<RowStartLayout>,
  ): RowWindow {
    const baseWindowSolid = computeRowWindowSolid({
      gap: optionsSolid.gap,
      overscanPx: optionsSolid.overscanPx,
      rowCount: layoutSolid.rowCount,
      starts: layoutSolid.starts,
      viewportBottom: optionsSolid.viewportBottom,
      viewportTop: optionsSolid.viewportTop,
    });
    return includeForcedRowSolid({
      forcedRow: optionsSolid.forcedRow,
      gap: optionsSolid.gap,
      rowCount: layoutSolid.rowCount,
      starts: layoutSolid.starts,
      windowRange: baseWindowSolid,
    });
  },
  buildGridWindowSolid = function buildGridWindowSolid(
    optionsSolid: Readonly<WindowBuildOptions>,
  ): WindowState {
    const layoutSolid = buildRowStartsSolid(optionsSolid),
      windowRangeSolid = resolveWindowRangeSolid(optionsSolid, layoutSolid);
    return buildWindowStateSolid(optionsSolid, windowRangeSolid);
  },
  isSameGridWindowSolid = function isSameGridWindowSolid(
    leftSolid: WindowState | undefined,
    rightSolid: WindowState,
  ): boolean {
    if (!leftSolid) {
      return false;
    }
    return (
      leftSolid.bottomSpacerHeight === rightSolid.bottomSpacerHeight &&
      leftSolid.columns === rightSolid.columns &&
      leftSolid.endIndex === rightSolid.endIndex &&
      leftSolid.endRow === rightSolid.endRow &&
      leftSolid.gap === rightSolid.gap &&
      leftSolid.startIndex === rightSolid.startIndex &&
      leftSolid.startRow === rightSolid.startRow &&
      leftSolid.topSpacerHeight === rightSolid.topSpacerHeight
    );
  },
  initialGridWindowSolid = function initialGridWindowSolid(
    itemCountSolid: number,
  ): WindowState {
    return buildGridWindowSolid({
      columns: DEFAULT_COLUMNSSolid,
      defaultHeight: DEFAULT_ROW_HEIGHTSolid,
      forcedRow: undefined,
      gap: DEFAULT_GAPSolid,
      heights: new Map(),
      itemCount: itemCountSolid,
      overscanPx: overscanForSolid(DEFAULT_ROW_HEIGHTSolid, DEFAULT_GAPSolid),
      viewportBottom:
        INITIAL_RENDER_ROWSSolid * (DEFAULT_ROW_HEIGHTSolid + DEFAULT_GAPSolid),
      viewportTop: 0,
    });
  },
  showcaseGridLayoutModuleSolid = {
    DEFAULT_COLUMNS: DEFAULT_COLUMNSSolid,
    DEFAULT_GAP: DEFAULT_GAPSolid,
    DEFAULT_ROW_HEIGHT: DEFAULT_ROW_HEIGHTSolid,
    INITIAL_RENDER_ROWS: INITIAL_RENDER_ROWSSolid,
    buildGridWindow: buildGridWindowSolid,
    buildRowStarts: buildRowStartsSolid,
    computeRowWindow: computeRowWindowSolid,
    includeForcedRow: includeForcedRowSolid,
    initialGridWindow: initialGridWindowSolid,
    isSameGridWindow: isSameGridWindowSolid,
    overscanFor: overscanForSolid,
  };

export default showcaseGridLayoutModuleSolid;
