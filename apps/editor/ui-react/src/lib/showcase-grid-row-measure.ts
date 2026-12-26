import domTypeGuards from "./dom-guards";

interface RowHeights {
  readonly get: (row: number) => number | undefined;
  readonly set: (row: number, height: number) => unknown;
}

interface RowHeightOptions {
  readonly columns: number;
  readonly grid: LockedHTMLElement;
  readonly heights: RowHeights;
  readonly onlyMissing: boolean;
  readonly startIndex: number;
}

interface RowScan {
  readonly currentMax: number;
  readonly currentRow: number;
  readonly skipCurrent: boolean;
}

const flushRowHeight = function flushRowHeight(
    heights: RowHeights,
    row: number,
    height: number,
  ): void {
    if (row < 0 || height <= 0 || heights.get(row) === height) {
      return;
    }
    heights.set(row, height);
  },
  nextRowScan = function nextRowScan(
    scan: Readonly<RowScan>,
    options: Readonly<RowHeightOptions>,
    row: number,
  ): RowScan {
    if (row === scan.currentRow) {
      return scan;
    }
    flushRowHeight(options.heights, scan.currentRow, scan.currentMax);
    return {
      currentMax: 0,
      currentRow: row,
      skipCurrent:
        options.onlyMissing && options.heights.get(row) !== undefined,
    };
  },
  addCellToRow = function addCellToRow(
    scan: Readonly<RowScan>,
    cell: LockedHTMLElement,
  ): RowScan {
    if (scan.skipCurrent) {
      return scan;
    }
    const { height } = cell.getBoundingClientRect();
    if (!Number.isFinite(height) || height <= scan.currentMax) {
      return scan;
    }
    return { ...scan, currentMax: height };
  },
  scanRowCell = function scanRowCell(
    scan: Readonly<RowScan>,
    options: Readonly<RowHeightOptions>,
    entry: readonly [number, LockedHTMLElement],
  ): RowScan {
    const [index, cell] = entry,
      row = Math.floor((options.startIndex + index) / options.columns),
      nextScan = nextRowScan(scan, options, row);
    return addCellToRow(nextScan, cell);
  },
  measureRowHeights = function measureRowHeights(
    options: Readonly<RowHeightOptions>,
  ): void {
    const grid = domTypeGuards.requireHTMLElement(options.grid),
      cells = grid.querySelectorAll<HTMLElement>(
        ":scope > .showcase-reorder-cell",
      );
    let scan: RowScan = {
      currentMax: 0,
      currentRow: -1,
      skipCurrent: false,
    };
    for (const entry of [...cells].entries()) {
      scan = scanRowCell(scan, options, entry);
    }
    flushRowHeight(options.heights, scan.currentRow, scan.currentMax);
  },
  showcaseGridRowMeasureModule = {
    measureRowHeights,
  };

export default showcaseGridRowMeasureModule;
