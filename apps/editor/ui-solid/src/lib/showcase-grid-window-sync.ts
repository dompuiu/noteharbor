/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-grid-window-sync module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type ShowcaseGridLayoutTypes from "./showcase-grid-layout-types";
import type ShowcaseGridWindowTypes from "./showcase-grid-window-types";
import showcaseGridLayoutModule from "./showcase-grid-layout";
import showcaseGridMeasureModule from "./showcase-grid-measure";
import showcaseGridRowMeasureModule from "./showcase-grid-row-measure";

type GridGeometry = ShowcaseGridLayoutTypes["GridGeometry"];
type GridViewport = ShowcaseGridLayoutTypes["GridViewport"];
type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowSyncOptions = ShowcaseGridWindowTypes["GridWindowSyncOptions"];
type PendingFocus = ShowcaseGridWindowTypes["PendingFocus"];

interface SyncState {
  readonly geometry: GridGeometry;
  readonly grid: LockedHTMLElement;
}

interface GridWindowSyncMode {
  readonly shouldBuffer: boolean;
  readonly shouldUseCache: boolean;
}

interface PendingFinishOptions {
  readonly gridReference: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly hasChanged: boolean;
  readonly pendingFocus: LockedReferenceObject<PendingFocus | undefined>;
}

const {
    DEFAULT_ROW_HEIGHT: DEFAULT_ROW_HEIGHTSolid,
    /* jscpd:ignore-end */
    buildGridWindow: buildGridWindowSolid,
    isSameGridWindow: isSameGridWindowSolid,
    overscanFor: overscanForSolid,
  } = showcaseGridLayoutModule,
  {
    readGridGeometry: readGridGeometrySolid,
    readGridViewport: readGridViewportSolid,
  } = showcaseGridMeasureModule,
  { measureRowHeights: measureRowHeightsSolid } = showcaseGridRowMeasureModule,
  clearHeightCacheSolid = function clearHeightCacheSolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
  ): void {
    measurementsSolid.heights.clear();
    Reflect.set(
      measurementsSolid.defaultHeight,
      "current",
      DEFAULT_ROW_HEIGHTSolid,
    );
  },
  applyOptionInvalidationSolid = function applyOptionInvalidationSolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
    optionsSolid: Readonly<GridWindowSyncOptions>,
  ): void {
    const hasItemsChangedSolid =
        measurementsSolid.items.current !== optionsSolid.items,
      hasLayoutChangedSolid =
        measurementsSolid.layoutKey.current !== optionsSolid.layoutKey;
    if (!hasItemsChangedSolid && !hasLayoutChangedSolid) {
      return;
    }
    Reflect.set(measurementsSolid.items, "current", optionsSolid.items);
    Reflect.set(measurementsSolid.layoutKey, "current", optionsSolid.layoutKey);
    clearHeightCacheSolid(measurementsSolid);
    if (hasLayoutChangedSolid) {
      Reflect.set(measurementsSolid.geometryReady, "current", false);
    }
  },
  updateDefaultHeightSolid = function updateDefaultHeightSolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
    hasHeightsSolid: boolean,
  ): void {
    if (hasHeightsSolid || measurementsSolid.heights.size === 0) {
      return;
    }
    const cursorSolid = measurementsSolid.heights.values().next();
    if (cursorSolid.done !== true && typeof cursorSolid.value === "number") {
      Reflect.set(
        measurementsSolid.defaultHeight,
        "current",
        cursorSolid.value,
      );
    }
  },
  resolveGeometrySolid = function resolveGeometrySolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
    gridSolid: LockedHTMLElement,
  ): GridGeometry {
    const geometrySolid = readGridGeometrySolid(gridSolid);
    if (geometrySolid.columns !== measurementsSolid.columns.current) {
      Reflect.set(measurementsSolid.columns, "current", geometrySolid.columns);
      clearHeightCacheSolid(measurementsSolid);
    }
    Reflect.set(measurementsSolid.gap, "current", geometrySolid.gap);
    Reflect.set(measurementsSolid.geometryReady, "current", true);
    return geometrySolid;
  },
  cachedGeometrySolid = function cachedGeometrySolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
  ): GridGeometry {
    return {
      columns: measurementsSolid.columns.current,
      gap: measurementsSolid.gap.current,
    };
  },
  geometryForSolid = function geometryForSolid(
    measurementsSolid: Readonly<GridWindowMeasurements>,
    gridSolid: LockedHTMLElement,
    shouldUseCacheSolid: boolean,
  ): GridGeometry {
    if (shouldUseCacheSolid && measurementsSolid.geometryReady.current) {
      return cachedGeometrySolid(measurementsSolid);
    }
    return resolveGeometrySolid(measurementsSolid, gridSolid);
  },
  resolveEnabledSyncStateSolid = function resolveEnabledSyncStateSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    gridSolid: LockedHTMLElement,
    shouldUseCacheSolid: boolean,
  ): SyncState {
    const measurementsSolid = optionsSolid.measurements.current;
    applyOptionInvalidationSolid(measurementsSolid, optionsSolid);
    return {
      geometry: geometryForSolid(
        measurementsSolid,
        gridSolid,
        shouldUseCacheSolid,
      ),
      grid: gridSolid,
    };
  },
  resolveSyncStateSolid = function resolveSyncStateSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    shouldUseCacheSolid: boolean,
  ): SyncState | undefined {
    const gridSolid = optionsSolid.gridReference.current;
    if (!optionsSolid.isEnabled || !gridSolid) {
      return undefined;
    }
    return resolveEnabledSyncStateSolid(
      optionsSolid,
      gridSolid,
      shouldUseCacheSolid,
    );
  },
  measureCurrentRowsSolid = function measureCurrentRowsSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    stateSolid: Readonly<SyncState>,
  ): void {
    // The DOM grid lays cells out in the measured columns even when the
    // Stored window still carries old columns. From the first row the
    // Index mapping matches the DOM, so measuring now skips an extra
    // Empty render pass.
    if (
      optionsSolid.currentWindow.columns !== stateSolid.geometry.columns &&
      optionsSolid.currentWindow.startIndex !== 0
    ) {
      return;
    }
    const measurementsSolid = optionsSolid.measurements.current,
      hasHeightsSolid = measurementsSolid.heights.size > 0;
    measureRowHeightsSolid({
      columns: stateSolid.geometry.columns,
      grid: stateSolid.grid,
      heights: measurementsSolid.heights,
      onlyMissing: true,
      startIndex: optionsSolid.currentWindow.startIndex,
    });
    updateDefaultHeightSolid(measurementsSolid, hasHeightsSolid);
  },
  forcedRowForSolid = function forcedRowForSolid(
    pendingSolid: Readonly<PendingFocus> | undefined,
    columnsSolid: number,
  ): number | undefined {
    if (pendingSolid === undefined) {
      return undefined;
    }
    return Math.floor(pendingSolid.index / columnsSolid);
  },
  buildSyncedWindowSolid = function buildSyncedWindowSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    geometrySolid: Readonly<GridGeometry>,
    viewportSolid: Readonly<GridViewport>,
  ): ShowcaseGridWindowTypes["GridWindowState"] {
    const measurementsSolid = optionsSolid.measurements.current,
      defaultHeightSolid = measurementsSolid.defaultHeight.current,
      gapSolid = measurementsSolid.gap.current;
    return buildGridWindowSolid({
      columns: geometrySolid.columns,
      defaultHeight: defaultHeightSolid,
      forcedRow: forcedRowForSolid(
        optionsSolid.pendingFocus.current,
        geometrySolid.columns,
      ),
      gap: gapSolid,
      heights: measurementsSolid.heights,
      itemCount: optionsSolid.itemCount,
      overscanPx: overscanForSolid(defaultHeightSolid, gapSolid),
      viewportBottom: viewportSolid.localBottom,
      viewportTop: viewportSolid.localTop,
    });
  },
  MAX_BUFFERED_ROW_SHIFTSolid = 2,
  isGridWindowShiftBufferedSolid = function isGridWindowShiftBufferedSolid(
    currentSolid: Readonly<ShowcaseGridWindowTypes["GridWindowState"]>,
    nextSolid: Readonly<ShowcaseGridWindowTypes["GridWindowState"]>,
  ): boolean {
    if (
      currentSolid.columns !== nextSolid.columns ||
      currentSolid.gap !== nextSolid.gap
    ) {
      return false;
    }
    const startDiffSolid = nextSolid.startRow - currentSolid.startRow,
      endDiffSolid = nextSolid.endRow - currentSolid.endRow;
    if (startDiffSolid === 0 && endDiffSolid === 0) {
      return false;
    }
    return (
      Math.abs(startDiffSolid) <= MAX_BUFFERED_ROW_SHIFTSolid &&
      Math.abs(endDiffSolid) <= MAX_BUFFERED_ROW_SHIFTSolid
    );
  },
  shouldKeepCurrentGridWindowSolid = function shouldKeepCurrentGridWindowSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    nextSolid: Readonly<ShowcaseGridWindowTypes["GridWindowState"]>,
    shouldBufferSolid: boolean,
  ): boolean {
    if (!shouldBufferSolid || optionsSolid.pendingFocus.current !== undefined) {
      return false;
    }
    return isGridWindowShiftBufferedSolid(
      optionsSolid.currentWindow,
      nextSolid,
    );
  },
  hasUpdatedGridWindowSolid = function hasUpdatedGridWindowSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    stateSolid: Readonly<SyncState>,
    modeSolid: Readonly<GridWindowSyncMode>,
  ): boolean {
    const { scroller: scrollerSolid } = optionsSolid.measurements.current,
      viewportSolid = readGridViewportSolid(
        stateSolid.grid,
        scrollerSolid.current,
        modeSolid.shouldUseCache,
      ),
      nextSolid = buildSyncedWindowSolid(
        optionsSolid,
        stateSolid.geometry,
        viewportSolid,
      );
    Reflect.set(scrollerSolid, "current", viewportSolid.scroller);
    if (
      isSameGridWindowSolid(optionsSolid.currentWindow, nextSolid) ||
      shouldKeepCurrentGridWindowSolid(
        optionsSolid,
        nextSolid,
        modeSolid.shouldBuffer,
      )
    ) {
      return false;
    }
    optionsSolid.setWindow(nextSolid);
    return true;
  },
  deferredMeasureSolid = new WeakMap<
    GridWindowMeasurements,
    ReturnType<typeof setTimeout>
  >(),
  cancelDeferredMeasureSolid = function cancelDeferredMeasureSolid(
    measurementsSolid: GridWindowMeasurements,
  ): void {
    const handleSolid = deferredMeasureSolid.get(measurementsSolid);
    if (handleSolid === undefined) {
      return;
    }
    clearTimeout(handleSolid);
    deferredMeasureSolid.delete(measurementsSolid);
  },
  completeDeferredMeasureSolid = function completeDeferredMeasureSolid(
    optionsSolid: GridWindowSyncOptions,
  ): void {
    const stateSolid = resolveSyncStateSolid(optionsSolid, true);
    if (stateSolid === undefined) {
      return;
    }
    measureCurrentRowsSolid(optionsSolid, stateSolid);
    hasUpdatedGridWindowSolid(optionsSolid, stateSolid, {
      shouldBuffer: false,
      shouldUseCache: true,
    });
  },
  scheduleDeferredMeasureSolid = function scheduleDeferredMeasureSolid(
    optionsSolid: GridWindowSyncOptions,
  ): void {
    const measurementsSolid = optionsSolid.measurements.current;
    cancelDeferredMeasureSolid(measurementsSolid);
    deferredMeasureSolid.set(
      measurementsSolid,
      setTimeout((): void => {
        deferredMeasureSolid.delete(measurementsSolid);
        completeDeferredMeasureSolid(optionsSolid);
      }, 0),
    );
  },
  hasSyncedGridWindowSolid = function hasSyncedGridWindowSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
    shouldUseCacheSolid: boolean,
    shouldMeasureSolid: boolean,
  ): boolean {
    const stateSolid = resolveSyncStateSolid(optionsSolid, shouldUseCacheSolid);
    if (!stateSolid) {
      return false;
    }
    if (shouldMeasureSolid) {
      measureCurrentRowsSolid(optionsSolid, stateSolid);
    }
    return hasUpdatedGridWindowSolid(optionsSolid, stateSolid, {
      shouldBuffer: !shouldMeasureSolid,
      shouldUseCache: shouldUseCacheSolid,
    });
  },
  refreshGridWindowSolid = function refreshGridWindowSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
  ): void {
    const measurementsSolid = optionsSolid.measurements.current;
    clearHeightCacheSolid(measurementsSolid);
    Reflect.set(measurementsSolid.geometryReady, "current", false);
    void hasSyncedGridWindowSolid(optionsSolid, false, true);
  },
  hasGridWindowChangedSolid = function hasGridWindowChangedSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
  ): boolean {
    return hasSyncedGridWindowSolid(optionsSolid, true, true);
  },
  syncGridWindowScrollSolid = function syncGridWindowScrollSolid(
    optionsSolid: Readonly<GridWindowSyncOptions>,
  ): void {
    void hasSyncedGridWindowSolid(optionsSolid, true, false);
  },
  pendingTargetForSolid = function pendingTargetForSolid(
    optionsSolid: Readonly<PendingFinishOptions>,
  ): HTMLElement | undefined {
    const pendingSolid = optionsSolid.pendingFocus.current;
    if (!pendingSolid) {
      return undefined;
    }
    return (
      optionsSolid.gridReference.current?.querySelector<HTMLElement>(
        pendingSolid.selector,
      ) ?? undefined
    );
  },
  finishPendingFocusSolid = function finishPendingFocusSolid(
    optionsSolid: Readonly<PendingFinishOptions>,
  ): void {
    const pendingSolid = optionsSolid.pendingFocus.current,
      targetSolid = pendingTargetForSolid(optionsSolid);
    if (pendingSolid && targetSolid) {
      Reflect.set(optionsSolid.pendingFocus, "current", undefined);
      targetSolid.focus();
      return;
    }
    if (pendingSolid && !optionsSolid.hasChanged) {
      Reflect.set(optionsSolid.pendingFocus, "current", undefined);
    }
  },
  showcaseGridWindowSyncModuleSolid = {
    cancelDeferredMeasure: cancelDeferredMeasureSolid,
    finishPendingFocus: finishPendingFocusSolid,
    hasGridWindowChanged: hasGridWindowChangedSolid,
    refreshGridWindow: refreshGridWindowSolid,
    scheduleDeferredMeasure: scheduleDeferredMeasureSolid,
    syncGridWindowScroll: syncGridWindowScrollSolid,
  };

export default showcaseGridWindowSyncModuleSolid;
