/* oxlint-disable eslint/complexity, eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, vitest/max-expects, vitest/padding-around-all -- Coverage scenarios share the sync fixture and assertions, including deferred measurement. */
import { describe, expect, test, vi } from "vitest";
import { createSignal, flush } from "solid-js";
import domTypeGuards from "../../src/lib/dom-guards";
import showcaseGridLayoutModule from "../../src/lib/showcase-grid-layout";
import showcaseGridWindowSyncModule from "../../src/lib/showcase-grid-window-sync";
import fixturesModule from "../support/fixtures";
import type ShowcaseGridWindowTypes from "../../src/lib/showcase-grid-window-types";

type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type GridWindowSyncOptions = ShowcaseGridWindowTypes["GridWindowSyncOptions"];

const { makeShowcaseNode } = fixturesModule,
  { initialGridWindow } = showcaseGridLayoutModule,
  {
    cancelDeferredMeasure,
    finishPendingFocus,
    hasGridWindowChanged,
    refreshGridWindow,
    scheduleDeferredMeasure,
    syncGridWindowScroll,
  } = showcaseGridWindowSyncModule,
  NODE_ID = 31,
  ITEMS = [
    makeShowcaseNode({ id: NODE_ID, node_type: "note", note_id: NODE_ID }),
  ],
  LAYOUT_KEY = "layout",
  GRID_COLUMNS = 2,
  GRID_GAP = 10,
  CELL_HEIGHT = 120,
  DEFAULT_HEIGHT = 320,
  FIRST_ROW_HEIGHT = 999,
  BUFFERED_COLUMNS = 4,
  BUFFERED_GAP = 16,
  BUFFERED_ITEM_COUNT = 8,
  OLD_END_INDEX = 5,
  NEW_END_INDEX = 8,
  makeRect = function makeRect(
    top: number,
    height: number,
    width: number,
  ): LockedDOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top,
      width,
      x: 0,
      y: top,
    };
  },
  createGrid = function createGrid(hasCell: boolean): HTMLElement {
    const grid = document.createElement("div");
    grid.style.gridTemplateColumns = `repeat(${GRID_COLUMNS}, minmax(0, 1fr))`;
    grid.style.rowGap = `${GRID_GAP}px`;
    if (hasCell) {
      const cell = document.createElement("div");
      cell.setAttribute("class", "showcase-reorder-cell");
      Reflect.set(cell, "getBoundingClientRect", () =>
        makeRect(0, CELL_HEIGHT, 100),
      );
      grid.append(cell);
    }
    document.body.append(grid);
    return grid;
  },
  createMeasurements = function createMeasurements(): GridWindowMeasurements {
    return {
      columns: { current: 1 },
      defaultHeight: { current: 100 },
      gap: { current: 0 },
      geometryReady: { current: false },
      heights: new Map<number, number>(),
      items: { current: ITEMS },
      layoutKey: { current: LAYOUT_KEY },
      scroller: { current: undefined },
    };
  },
  createOptions = function createOptions(
    grid: HTMLElement,
    measurements: GridWindowMeasurements,
    currentWindow: GridWindowState,
    itemCount: number,
  ): {
    readonly options: GridWindowSyncOptions;
    readonly windowState: () => GridWindowState;
  } {
    const [windowState, setWindow] = createSignal<GridWindowState>(
        initialGridWindow(0),
      ),
      options: GridWindowSyncOptions = {
        currentWindow,
        gridReference: {
          current: domTypeGuards.requireHTMLElement(grid),
        },
        isEnabled: true,
        itemCount,
        items: ITEMS,
        layoutKey: LAYOUT_KEY,
        measurements: { current: measurements },
        pendingFocus: { current: undefined },
        setWindow,
      };
    return { options, windowState };
  },
  makeWindow = function makeWindow(
    columns: number,
    gap: number,
    endRow: number,
    endIndex: number,
  ): GridWindowState {
    return {
      bottomSpacerHeight: 0,
      columns,
      endIndex,
      endRow,
      gap,
      startIndex: 0,
      startRow: 0,
      topSpacerHeight: 0,
    };
  },
  expectGeometryAndRowsMeasured =
    function expectGeometryAndRowsMeasured(): void {
      const grid = createGrid(true),
        measurements = createMeasurements(),
        currentWindow = makeWindow(GRID_COLUMNS, GRID_GAP, 0, 0),
        { options, windowState } = createOptions(
          grid,
          measurements,
          currentWindow,
          ITEMS.length,
        );

      expect(hasGridWindowChanged(options)).toBe(true);
      flush();
      expect(measurements.columns.current).toBe(GRID_COLUMNS);
      expect(measurements.gap.current).toBe(GRID_GAP);
      expect(measurements.geometryReady.current).toBe(true);
      expect(measurements.heights.get(0)).toBe(CELL_HEIGHT);
      expect(measurements.defaultHeight.current).toBe(CELL_HEIGHT);
      expect(windowState()).toMatchObject({
        columns: GRID_COLUMNS,
        endIndex: ITEMS.length,
      });

      grid.remove();
    },
  expectMeasurementSkippedOnColumnMismatch =
    function expectMeasurementSkippedOnColumnMismatch(): void {
      const grid = createGrid(true),
        measurements = createMeasurements(),
        currentWindow = {
          ...makeWindow(1, GRID_GAP, 0, 0),
          startIndex: 1,
        },
        { options, windowState } = createOptions(
          grid,
          measurements,
          currentWindow,
          ITEMS.length,
        );

      measurements.heights.set(0, FIRST_ROW_HEIGHT);

      expect(hasGridWindowChanged(options)).toBe(true);
      flush();
      expect(measurements.columns.current).toBe(GRID_COLUMNS);
      expect(measurements.heights.size).toBe(0);
      expect(measurements.defaultHeight.current).toBe(DEFAULT_HEIGHT);
      expect(windowState()).toMatchObject({
        columns: GRID_COLUMNS,
        endIndex: ITEMS.length,
      });

      grid.remove();
    },
  expectMeasuredFromFirstRowOnColumnMismatch =
    function expectMeasuredFromFirstRowOnColumnMismatch(): void {
      const grid = createGrid(true),
        measurements = createMeasurements(),
        currentWindow = makeWindow(1, GRID_GAP, 0, 0),
        { options, windowState } = createOptions(
          grid,
          measurements,
          currentWindow,
          ITEMS.length,
        );

      expect(hasGridWindowChanged(options)).toBe(true);
      flush();
      expect(measurements.columns.current).toBe(GRID_COLUMNS);
      expect(measurements.heights.get(0)).toBe(CELL_HEIGHT);
      expect(measurements.defaultHeight.current).toBe(CELL_HEIGHT);
      expect(windowState()).toMatchObject({
        columns: GRID_COLUMNS,
        endIndex: ITEMS.length,
      });

      grid.remove();
    },
  expectRefreshClearsCache = function expectRefreshClearsCache(): void {
    const grid = createGrid(false),
      measurements = createMeasurements(),
      currentWindow = makeWindow(GRID_COLUMNS, GRID_GAP, 1, 1),
      { options } = createOptions(
        grid,
        measurements,
        currentWindow,
        ITEMS.length,
      );

    measurements.columns.current = GRID_COLUMNS;
    measurements.gap.current = GRID_GAP;
    measurements.defaultHeight.current = 200;
    measurements.geometryReady.current = true;
    measurements.heights.set(0, FIRST_ROW_HEIGHT);

    refreshGridWindow(options);
    flush();

    expect(measurements.heights.size).toBe(0);
    expect(measurements.defaultHeight.current).toBe(DEFAULT_HEIGHT);
    expect(measurements.geometryReady.current).toBe(true);

    grid.remove();
  },
  expectPendingFocusCleared = function expectPendingFocusCleared(): void {
    const grid = createGrid(false),
      pendingFocus: LockedReferenceObject<
        ShowcaseGridWindowTypes["PendingFocus"] | undefined
      > = {
        current: { index: 0, selector: ".missing-card" },
      };

    finishPendingFocus({
      gridReference: {
        current: domTypeGuards.requireHTMLElement(grid),
      },
      hasChanged: false,
      pendingFocus,
    });

    expect(pendingFocus.current).toBeUndefined();

    grid.remove();
  },
  expectDeferredMeasurement = function expectDeferredMeasurement(): void {
    const grid = createGrid(true),
      measurements = createMeasurements(),
      currentWindow = makeWindow(GRID_COLUMNS, GRID_GAP, 0, 0),
      { options, windowState } = createOptions(
        grid,
        measurements,
        currentWindow,
        ITEMS.length,
      );
    measurements.columns.current = GRID_COLUMNS;
    measurements.gap.current = GRID_GAP;
    measurements.geometryReady.current = true;
    vi.useFakeTimers();
    try {
      scheduleDeferredMeasure(options);
      scheduleDeferredMeasure(options);
      expect(measurements.heights.size).toBe(0);
      vi.advanceTimersByTime(0);
      flush();
      expect(measurements.heights.get(0)).toBe(CELL_HEIGHT);
      expect(measurements.defaultHeight.current).toBe(CELL_HEIGHT);
      expect(windowState()).toMatchObject({
        columns: GRID_COLUMNS,
        endIndex: ITEMS.length,
      });
      measurements.heights.clear();
      scheduleDeferredMeasure(options);
      cancelDeferredMeasure(measurements);
      vi.advanceTimersByTime(0);
      expect(measurements.heights.size).toBe(0);
    } finally {
      vi.useRealTimers();
      grid.remove();
    }
  },
  expectScrollBuffering = function expectScrollBuffering(): void {
    const grid = createGrid(false),
      measurements = createMeasurements();
    measurements.columns.current = BUFFERED_COLUMNS;
    measurements.gap.current = BUFFERED_GAP;
    measurements.defaultHeight.current = DEFAULT_HEIGHT;
    measurements.geometryReady.current = true;
    measurements.heights.clear();

    const { options: columnOptions, windowState: columnWindow } = createOptions(
      grid,
      measurements,
      makeWindow(2, BUFFERED_GAP, 1, 2),
      BUFFERED_ITEM_COUNT,
    );

    syncGridWindowScroll(columnOptions);
    flush();
    expect(columnWindow()).toMatchObject({
      columns: BUFFERED_COLUMNS,
      endIndex: BUFFERED_ITEM_COUNT,
    });

    const { options: rowOptions, windowState: rowWindow } = createOptions(
      grid,
      measurements,
      makeWindow(BUFFERED_COLUMNS, BUFFERED_GAP, 2, OLD_END_INDEX),
      BUFFERED_ITEM_COUNT,
    );

    syncGridWindowScroll(rowOptions);
    flush();
    expect(rowWindow()).toMatchObject({
      columns: BUFFERED_COLUMNS,
      endIndex: NEW_END_INDEX,
    });

    grid.remove();
  };

describe("showcase grid window sync coverage", () => {
  test("resolves geometry and measures default height from the first row", () => {
    expect.hasAssertions();

    expectGeometryAndRowsMeasured();
  });

  test("skips measurement when window columns differ from geometry", () => {
    expect.hasAssertions();

    expectMeasurementSkippedOnColumnMismatch();
  });

  test("measures from the first row when window columns differ from geometry", () => {
    expect.hasAssertions();

    expectMeasuredFromFirstRowOnColumnMismatch();
  });

  test("refreshes cached geometry and finishes pending focus", () => {
    expect.hasAssertions();

    expectRefreshClearsCache();
    expectPendingFocusCleared();
  });

  test("does not buffer scroll shifts for column changes or equal row ranges", () => {
    expect.hasAssertions();

    expectScrollBuffering();
  });

  test("coalesces deferred row measurements and cancels pending work", () => {
    expect.hasAssertions();

    expectDeferredMeasurement();
  });
});
