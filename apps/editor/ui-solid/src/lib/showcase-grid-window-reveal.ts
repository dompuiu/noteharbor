/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-grid-window-reveal module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";
import type { FocusController } from "./showcase-grid-focus";
import type ShowcaseGridLayoutTypes from "./showcase-grid-layout-types";
import type ShowcaseGridWindowTypes from "./showcase-grid-window-types";
import showcaseGridLayoutModule from "./showcase-grid-layout";
import showcaseGridMeasureModule from "./showcase-grid-measure";

type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type GridViewport = ShowcaseGridLayoutTypes["GridViewport"];
type RowStartLayout = ShowcaseGridLayoutTypes["RowStartLayout"];
type RevealContext = ShowcaseGridWindowTypes["RevealContext"];
type GridControllerOptions = ShowcaseGridWindowTypes["GridControllerOptions"];

interface RevealRow {
  readonly row: number;
  readonly rowHeight: number;
  readonly rowTop: number;
}

interface RevealWindowInput {
  readonly context: Readonly<RevealContext>;
  readonly grid: LockedHTMLElement;
  readonly measurements: Readonly<GridWindowMeasurements>;
  readonly row: number;
}

interface RevealTarget {
  readonly context: Readonly<RevealContext>;
  readonly grid: LockedHTMLElement;
  readonly index: number;
  readonly selector: string;
}

interface RevealCallbacks {
  readonly revealIndex: (indexSolid: number) => boolean;
  /* jscpd:ignore-end */
  readonly revealNode: (nodeIdSolid: number, selectorSolid?: string) => boolean;
}

const {
    buildGridWindow: buildGridWindowSolid,
    buildRowStarts: buildRowStartsSolid,
    isSameGridWindow: isSameGridWindowSolid,
    overscanFor: overscanForSolid,
  } = showcaseGridLayoutModule,
  {
    readGridViewport: readGridViewportSolid,
    scrollGridRow: scrollGridRowSolid,
  } = showcaseGridMeasureModule,
  FALLBACK_VIEWPORT_HEIGHTSolid = 768,
  resolveRevealSelectorSolid = function resolveRevealSelectorSolid(
    itemSolid: DomainTypes.ShowcaseNode,
    selectorSolid: string | undefined,
  ): string {
    if (selectorSolid !== undefined && selectorSolid !== "") {
      return selectorSolid;
    }
    return `.showcase-card[data-showcase-node-id="${itemSolid.id}"]`;
  },
  isExistingCardFocusedSolid = function isExistingCardFocusedSolid(
    gridSolid: LockedHTMLElement,
    selectorSolid: string,
  ): boolean {
    const existingSolid = gridSolid.querySelector<HTMLElement>(selectorSolid);
    if (existingSolid) {
      existingSolid.focus();
      return true;
    }
    return false;
  },
  rowIndexForSolid = function rowIndexForSolid(
    indexSolid: number,
    columnsSolid: number,
  ): number | undefined {
    if (columnsSolid <= 0) {
      return undefined;
    }
    return Math.floor(indexSolid / columnsSolid);
  },
  revealRowAtSolid = function revealRowAtSolid(
    rowSolid: number,
    gapSolid: number,
    layoutSolid: Readonly<RowStartLayout>,
  ): RevealRow {
    const rowTopSolid = layoutSolid.starts[rowSolid];
    return {
      row: rowSolid,
      rowHeight: layoutSolid.starts[rowSolid + 1] - rowTopSolid - gapSolid,
      rowTop: rowTopSolid,
    };
  },
  revealRowForSolid = function revealRowForSolid(
    indexSolid: number,
    measurementsSolid: Readonly<GridWindowMeasurements>,
    layoutSolid: Readonly<RowStartLayout>,
  ): RevealRow | undefined {
    const columnsSolid = measurementsSolid.columns.current,
      rowSolid = rowIndexForSolid(indexSolid, columnsSolid);
    if (rowSolid === undefined || rowSolid >= layoutSolid.rowCount) {
      return undefined;
    }
    return revealRowAtSolid(
      rowSolid,
      measurementsSolid.gap.current,
      layoutSolid,
    );
  },
  prepareRevealRowSolid = function prepareRevealRowSolid(
    contextSolid: Readonly<RevealContext>,
    indexSolid: number,
    measurementsSolid: Readonly<GridWindowMeasurements>,
  ): RevealRow | undefined {
    const columnsSolid = measurementsSolid.columns.current,
      layoutSolid = buildRowStartsSolid({
        columns: columnsSolid,
        defaultHeight: measurementsSolid.defaultHeight.current,
        gap: measurementsSolid.gap.current,
        heights: measurementsSolid.heights,
        itemCount: contextSolid.items.length,
      });
    return revealRowForSolid(indexSolid, measurementsSolid, layoutSolid);
  },
  revealedWindowForSolid = function revealedWindowForSolid(
    inputSolid: Readonly<RevealWindowInput>,
    viewportSolid: Readonly<GridViewport>,
  ): GridWindowState {
    const { context: contextSolid, measurements: measurementsSolid } =
        inputSolid,
      columnsSolid = measurementsSolid.columns.current,
      defaultHeightSolid = measurementsSolid.defaultHeight.current,
      gapSolid = measurementsSolid.gap.current;
    return buildGridWindowSolid({
      columns: columnsSolid,
      defaultHeight: defaultHeightSolid,
      forcedRow: inputSolid.row,
      gap: gapSolid,
      heights: measurementsSolid.heights,
      itemCount: contextSolid.items.length,
      overscanPx: overscanForSolid(defaultHeightSolid, gapSolid),
      viewportBottom: viewportSolid.localBottom,
      viewportTop: viewportSolid.localTop,
    });
  },
  scheduleRevealedWindowSolid = function scheduleRevealedWindowSolid(
    inputSolid: Readonly<RevealWindowInput>,
  ): void {
    const viewportSolid = readGridViewportSolid(
        inputSolid.grid,
        inputSolid.measurements.scroller.current,
      ),
      nextSolid = revealedWindowForSolid(inputSolid, viewportSolid);
    inputSolid.context.setWindow((currentSolid) => {
      if (isSameGridWindowSolid(currentSolid, nextSolid)) {
        return currentSolid;
      }
      return nextSolid;
    });
  },
  scrollAndScheduleRevealSolid = function scrollAndScheduleRevealSolid(
    targetSolid: Readonly<RevealTarget>,
    measurementsSolid: Readonly<GridWindowMeasurements>,
    rowSolid: Readonly<RevealRow>,
  ): void {
    scrollGridRowSolid({
      grid: targetSolid.grid,
      rowHeight: rowSolid.rowHeight,
      rowTop: rowSolid.rowTop,
      scroller: measurementsSolid.scroller.current,
    });
    scheduleRevealedWindowSolid({
      context: targetSolid.context,
      grid: targetSolid.grid,
      measurements: measurementsSolid,
      row: rowSolid.row,
    });
  },
  isRevealedRowFocusedSolid = function isRevealedRowFocusedSolid(
    targetSolid: Readonly<RevealTarget>,
  ): boolean {
    const measurementsSolid = targetSolid.context.measurements.current,
      rowSolid = prepareRevealRowSolid(
        targetSolid.context,
        targetSolid.index,
        measurementsSolid,
      );
    if (!rowSolid) {
      return false;
    }
    Reflect.set(targetSolid.context.pendingFocus, "current", {
      index: targetSolid.index,
      selector: targetSolid.selector,
    });
    scrollAndScheduleRevealSolid(targetSolid, measurementsSolid, rowSolid);
    return true;
  },
  revealTargetForSolid = function revealTargetForSolid(
    contextSolid: Readonly<RevealContext>,
    indexSolid: number,
    selectorSolid: string | undefined,
  ): RevealTarget | undefined {
    const gridSolid = contextSolid.gridReference.current;
    if (
      indexSolid < 0 ||
      indexSolid >= contextSolid.items.length ||
      !gridSolid
    ) {
      return undefined;
    }
    return {
      context: contextSolid,
      grid: gridSolid,
      index: indexSolid,
      selector: resolveRevealSelectorSolid(
        contextSolid.items[indexSolid],
        selectorSolid,
      ),
    };
  },
  isGridItemRevealedSolid = function isGridItemRevealedSolid(
    contextSolid: Readonly<RevealContext>,
    indexSolid: number,
    selectorSolid?: string,
  ): boolean {
    const targetSolid = revealTargetForSolid(
      contextSolid,
      indexSolid,
      selectorSolid,
    );
    if (!targetSolid) {
      return false;
    }
    if (isExistingCardFocusedSolid(targetSolid.grid, targetSolid.selector)) {
      return true;
    }
    return isRevealedRowFocusedSolid(targetSolid);
  },
  createRevealCallbacksSolid = function createRevealCallbacksSolid(
    contextSolid: Readonly<RevealContext>,
  ): RevealCallbacks {
    return {
      revealIndex: (indexSolid): boolean =>
        isGridItemRevealedSolid(contextSolid, indexSolid),
      revealNode: (nodeIdSolid, selectorSolid): boolean => {
        const indexSolid = contextSolid.items.findIndex(
          (itemSolid) => itemSolid.id === nodeIdSolid,
        );
        if (indexSolid === -1) {
          return false;
        }
        return isGridItemRevealedSolid(contextSolid, indexSolid, selectorSolid);
      },
    };
  },
  desktopViewportHeightSolid = function desktopViewportHeightSolid(): number {
    if (innerHeight > 0) {
      return innerHeight;
    }
    return FALLBACK_VIEWPORT_HEIGHTSolid;
  },
  computeControllerPageStepSolid = function computeControllerPageStepSolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
  ): number {
    const gapSolid = measurementsSolid.gap.current,
      firstHeightSolid =
        measurementsSolid.heights.get(0) ??
        measurementsSolid.defaultHeight.current,
      pitchSolid = firstHeightSolid + gapSolid,
      rowsSolid = Math.max(
        1,
        Math.floor(desktopViewportHeightSolid() / pitchSolid),
      );
    return Math.max(1, measurementsSolid.columns.current) * rowsSolid;
  },
  buildFocusControllerSolid = function buildFocusControllerSolid(
    optionsSolid: Readonly<GridControllerOptions>,
  ): FocusController {
    const callbacksSolid = createRevealCallbacksSolid(optionsSolid);
    return {
      pageStep: (): number =>
        computeControllerPageStepSolid(optionsSolid.measurements.current),
      readItems: (): readonly DomainTypes.ShowcaseNode[] => optionsSolid.items,
      revealIndex: callbacksSolid.revealIndex,
      revealNode: callbacksSolid.revealNode,
    };
  },
  showcaseGridWindowRevealModuleSolid = {
    buildFocusController: buildFocusControllerSolid,
  };

export default showcaseGridWindowRevealModuleSolid;
