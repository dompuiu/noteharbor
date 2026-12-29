/* oxlint-disable eslint/max-lines-per-function -- The showcase-grid-row-measure module keeps the ported React structure and co-located handlers. */
import domTypeGuards from "./dom-guards";

interface RowHeights {
  readonly get: (rowSolid: number) => number | undefined;
  readonly set: (rowSolid: number, heightSolid: number) => unknown;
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

const flushRowHeightSolid = function flushRowHeightSolid(
    heightsSolid: RowHeights,
    rowSolid: number,
    heightSolid: number,
  ): void {
    if (
      rowSolid < 0 ||
      heightSolid <= 0 ||
      heightsSolid.get(rowSolid) === heightSolid
    ) {
      return;
    }
    heightsSolid.set(rowSolid, heightSolid);
  },
  nextRowScanSolid = function nextRowScanSolid(
    scanSolid: Readonly<RowScan>,
    optionsSolid: Readonly<RowHeightOptions>,
    rowSolid: number,
  ): RowScan {
    if (rowSolid === scanSolid.currentRow) {
      return scanSolid;
    }
    flushRowHeightSolid(
      optionsSolid.heights,
      scanSolid.currentRow,
      scanSolid.currentMax,
    );
    return {
      currentMax: 0,
      currentRow: rowSolid,
      skipCurrent:
        optionsSolid.onlyMissing &&
        optionsSolid.heights.get(rowSolid) !== undefined,
    };
  },
  addCellToRowSolid = function addCellToRowSolid(
    scanSolid: Readonly<RowScan>,
    cellSolid: LockedHTMLElement,
  ): RowScan {
    if (scanSolid.skipCurrent) {
      return scanSolid;
    }
    const { height: heightSolid } = cellSolid.getBoundingClientRect();
    if (!Number.isFinite(heightSolid) || heightSolid <= scanSolid.currentMax) {
      return scanSolid;
    }
    return { ...scanSolid, currentMax: heightSolid };
  },
  scanRowCellSolid = function scanRowCellSolid(
    scanSolid: Readonly<RowScan>,
    optionsSolid: Readonly<RowHeightOptions>,
    entrySolid: readonly [number, LockedHTMLElement],
  ): RowScan {
    const [indexSolid, cellSolid] = entrySolid,
      rowSolid = Math.floor(
        (optionsSolid.startIndex + indexSolid) / optionsSolid.columns,
      ),
      nextScanSolid = nextRowScanSolid(scanSolid, optionsSolid, rowSolid);
    return addCellToRowSolid(nextScanSolid, cellSolid);
  },
  measureRowHeightsSolid = function measureRowHeightsSolid(
    optionsSolid: Readonly<RowHeightOptions>,
  ): void {
    const gridSolid = domTypeGuards.requireHTMLElement(optionsSolid.grid),
      cellsSolid = gridSolid.querySelectorAll<HTMLElement>(
        ":scope > .showcase-reorder-cell",
      );
    let scanSolid: RowScan = {
      currentMax: 0,
      currentRow: -1,
      skipCurrent: false,
    };
    for (const entrySolid of [...cellsSolid].entries()) {
      scanSolid = scanRowCellSolid(scanSolid, optionsSolid, entrySolid);
    }
    flushRowHeightSolid(
      optionsSolid.heights,
      scanSolid.currentRow,
      scanSolid.currentMax,
    );
  },
  showcaseGridRowMeasureModuleSolid = {
    measureRowHeights: measureRowHeightsSolid,
  };

export default showcaseGridRowMeasureModuleSolid;
