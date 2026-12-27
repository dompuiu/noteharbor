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

interface PendingFinishOptions {
  readonly gridReference: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly hasChanged: boolean;
  readonly pendingFocus: LockedReferenceObject<PendingFocus | undefined>;
}

const { DEFAULT_ROW_HEIGHT, buildGridWindow, isSameGridWindow, overscanFor } =
    showcaseGridLayoutModule,
  { readGridGeometry, readGridViewport } = showcaseGridMeasureModule,
  { measureRowHeights } = showcaseGridRowMeasureModule,
  clearHeightCache = function clearHeightCache(
    measurements: Readonly<GridWindowMeasurements>,
  ): void {
    measurements.heights.clear();
    Reflect.set(measurements.defaultHeight, "current", DEFAULT_ROW_HEIGHT);
  },
  applyOptionInvalidation = function applyOptionInvalidation(
    measurements: Readonly<GridWindowMeasurements>,
    options: Readonly<GridWindowSyncOptions>,
  ): void {
    const hasItemsChanged = measurements.items.current !== options.items,
      hasLayoutChanged = measurements.layoutKey.current !== options.layoutKey;
    if (!hasItemsChanged && !hasLayoutChanged) {
      return;
    }
    Reflect.set(measurements.items, "current", options.items);
    Reflect.set(measurements.layoutKey, "current", options.layoutKey);
    clearHeightCache(measurements);
    if (hasLayoutChanged) {
      Reflect.set(measurements.geometryReady, "current", false);
    }
  },
  updateDefaultHeight = function updateDefaultHeight(
    measurements: Readonly<GridWindowMeasurements>,
    hasHeights: boolean,
  ): void {
    if (hasHeights || measurements.heights.size === 0) {
      return;
    }
    const cursor = measurements.heights.values().next();
    if (cursor.done !== true && typeof cursor.value === "number") {
      Reflect.set(measurements.defaultHeight, "current", cursor.value);
    }
  },
  resolveGeometry = function resolveGeometry(
    measurements: Readonly<GridWindowMeasurements>,
    grid: LockedHTMLElement,
  ): GridGeometry {
    const geometry = readGridGeometry(grid);
    if (geometry.columns !== measurements.columns.current) {
      Reflect.set(measurements.columns, "current", geometry.columns);
      clearHeightCache(measurements);
    }
    Reflect.set(measurements.gap, "current", geometry.gap);
    Reflect.set(measurements.geometryReady, "current", true);
    return geometry;
  },
  cachedGeometry = function cachedGeometry(
    measurements: Readonly<GridWindowMeasurements>,
  ): GridGeometry {
    return {
      columns: measurements.columns.current,
      gap: measurements.gap.current,
    };
  },
  geometryFor = function geometryFor(
    measurements: Readonly<GridWindowMeasurements>,
    grid: LockedHTMLElement,
    shouldUseCache: boolean,
  ): GridGeometry {
    if (shouldUseCache && measurements.geometryReady.current) {
      return cachedGeometry(measurements);
    }
    return resolveGeometry(measurements, grid);
  },
  resolveEnabledSyncState = function resolveEnabledSyncState(
    options: Readonly<GridWindowSyncOptions>,
    grid: LockedHTMLElement,
    shouldUseCache: boolean,
  ): SyncState {
    const measurements = options.measurements.current;
    applyOptionInvalidation(measurements, options);
    return { geometry: geometryFor(measurements, grid, shouldUseCache), grid };
  },
  resolveSyncState = function resolveSyncState(
    options: Readonly<GridWindowSyncOptions>,
    shouldUseCache: boolean,
  ): SyncState | undefined {
    const grid = options.gridReference.current;
    if (!options.isEnabled || !grid) {
      return undefined;
    }
    return resolveEnabledSyncState(options, grid, shouldUseCache);
  },
  measureCurrentRows = function measureCurrentRows(
    options: Readonly<GridWindowSyncOptions>,
    state: Readonly<SyncState>,
  ): void {
    if (options.currentWindow.columns !== state.geometry.columns) {
      return;
    }
    const measurements = options.measurements.current,
      hasHeights = measurements.heights.size > 0;
    measureRowHeights({
      columns: state.geometry.columns,
      grid: state.grid,
      heights: measurements.heights,
      onlyMissing: true,
      startIndex: options.currentWindow.startIndex,
    });
    updateDefaultHeight(measurements, hasHeights);
  },
  forcedRowFor = function forcedRowFor(
    pending: Readonly<PendingFocus> | undefined,
    columns: number,
  ): number | undefined {
    if (pending === undefined) {
      return undefined;
    }
    return Math.floor(pending.index / columns);
  },
  buildSyncedWindow = function buildSyncedWindow(
    options: Readonly<GridWindowSyncOptions>,
    geometry: Readonly<GridGeometry>,
    viewport: Readonly<GridViewport>,
  ): ShowcaseGridWindowTypes["GridWindowState"] {
    const measurements = options.measurements.current,
      defaultHeight = measurements.defaultHeight.current,
      gap = measurements.gap.current;
    return buildGridWindow({
      columns: geometry.columns,
      defaultHeight,
      forcedRow: forcedRowFor(options.pendingFocus.current, geometry.columns),
      gap,
      heights: measurements.heights,
      itemCount: options.itemCount,
      overscanPx: overscanFor(defaultHeight, gap),
      viewportBottom: viewport.localBottom,
      viewportTop: viewport.localTop,
    });
  },
  MAX_BUFFERED_ROW_SHIFT = 2,
  isGridWindowShiftBuffered = function isGridWindowShiftBuffered(
    current: Readonly<ShowcaseGridWindowTypes["GridWindowState"]>,
    next: Readonly<ShowcaseGridWindowTypes["GridWindowState"]>,
  ): boolean {
    if (current.columns !== next.columns || current.gap !== next.gap) {
      return false;
    }
    const startDiff = next.startRow - current.startRow,
      endDiff = next.endRow - current.endRow;
    if (startDiff === 0 && endDiff === 0) {
      return false;
    }
    return (
      Math.abs(startDiff) <= MAX_BUFFERED_ROW_SHIFT &&
      Math.abs(endDiff) <= MAX_BUFFERED_ROW_SHIFT
    );
  },
  shouldKeepCurrentGridWindow = function shouldKeepCurrentGridWindow(
    options: Readonly<GridWindowSyncOptions>,
    next: Readonly<ShowcaseGridWindowTypes["GridWindowState"]>,
    shouldBuffer: boolean,
  ): boolean {
    if (!shouldBuffer || options.pendingFocus.current !== undefined) {
      return false;
    }
    return isGridWindowShiftBuffered(options.currentWindow, next);
  },
  hasUpdatedGridWindow = function hasUpdatedGridWindow(
    options: Readonly<GridWindowSyncOptions>,
    state: Readonly<SyncState>,
    shouldBuffer: boolean,
  ): boolean {
    const { scroller } = options.measurements.current,
      viewport = readGridViewport(state.grid, scroller.current),
      next = buildSyncedWindow(options, state.geometry, viewport);
    Reflect.set(scroller, "current", viewport.scroller);
    if (
      isSameGridWindow(options.currentWindow, next) ||
      shouldKeepCurrentGridWindow(options, next, shouldBuffer)
    ) {
      return false;
    }
    options.setWindow(next);
    return true;
  },
  hasSyncedGridWindow = function hasSyncedGridWindow(
    options: Readonly<GridWindowSyncOptions>,
    shouldUseCache: boolean,
    shouldMeasure: boolean,
  ): boolean {
    const state = resolveSyncState(options, shouldUseCache);
    if (!state) {
      return false;
    }
    if (shouldMeasure) {
      measureCurrentRows(options, state);
    }
    return hasUpdatedGridWindow(options, state, !shouldMeasure);
  },
  refreshGridWindow = function refreshGridWindow(
    options: Readonly<GridWindowSyncOptions>,
  ): void {
    const measurements = options.measurements.current;
    clearHeightCache(measurements);
    Reflect.set(measurements.geometryReady, "current", false);
    void hasSyncedGridWindow(options, false, true);
  },
  hasGridWindowChanged = function hasGridWindowChanged(
    options: Readonly<GridWindowSyncOptions>,
  ): boolean {
    return hasSyncedGridWindow(options, true, true);
  },
  syncGridWindowScroll = function syncGridWindowScroll(
    options: Readonly<GridWindowSyncOptions>,
  ): void {
    void hasSyncedGridWindow(options, true, false);
  },
  pendingTargetFor = function pendingTargetFor(
    options: Readonly<PendingFinishOptions>,
  ): HTMLElement | undefined {
    const pending = options.pendingFocus.current;
    if (!pending) {
      return undefined;
    }
    return (
      options.gridReference.current?.querySelector<HTMLElement>(
        pending.selector,
      ) ?? undefined
    );
  },
  finishPendingFocus = function finishPendingFocus(
    options: Readonly<PendingFinishOptions>,
  ): void {
    const pending = options.pendingFocus.current,
      target = pendingTargetFor(options);
    if (pending && target) {
      Reflect.set(options.pendingFocus, "current", undefined);
      target.focus();
      return;
    }
    if (pending && !options.hasChanged) {
      Reflect.set(options.pendingFocus, "current", undefined);
    }
  },
  showcaseGridWindowSyncModule = {
    finishPendingFocus,
    hasGridWindowChanged,
    refreshGridWindow,
    syncGridWindowScroll,
  };

export default showcaseGridWindowSyncModule;
