/* oxlint-disable eslint/complexity, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, vitest/padding-around-all -- Coverage scenarios share DOM rect fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import showcaseGridMeasureModule from "../../src/lib/showcase-grid-measure";

const { readGridGeometry, readGridViewport, scrollGridRow } =
    showcaseGridMeasureModule,
  GRID_WIDTH = 500,
  GRID_TOP = 40,
  WINDOW_HEIGHT = 500,
  WINDOW_SCROLL = 25,
  FALLBACK_HEIGHT = 768,
  CARD_MIN_WIDTH = 100,
  FALLBACK_COLUMNS = 4,
  TRACK_COLUMNS = 3,
  ROW_GAP = 12,
  FALLBACK_GAP = 10,
  EXPECTED_FALLBACK_COLUMNS = 4,
  SCROLLER_HEIGHT = 200,
  SCROLLER_TOP = 300,
  ROW_HEIGHT = 50,
  GRID_OFFSET_TOP = -100,
  EXPECTED_SCROLL_UP_TOP = 184,
  makeRect = function makeRect(top: number, height: number): LockedDOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: GRID_WIDTH,
      toJSON: () => ({}),
      top,
      width: GRID_WIDTH,
      x: 0,
      y: top,
    };
  },
  stubRect = function stubRect(
    element: HTMLElement,
    top: number,
    height: number,
  ): void {
    Reflect.set(element, "getBoundingClientRect", () => makeRect(top, height));
  },
  expectTrackAndFallbackGeometry =
    function expectTrackAndFallbackGeometry(): void {
      const trackGrid = document.createElement("div");
      trackGrid.style.gridTemplateColumns = "100px 100px 100px";
      trackGrid.style.rowGap = `${ROW_GAP}px`;
      document.body.append(trackGrid);

      expect(
        readGridGeometry(domTypeGuards.requireHTMLElement(trackGrid)),
      ).toStrictEqual({ columns: TRACK_COLUMNS, gap: ROW_GAP });

      const fallbackGrid = document.createElement("div");
      fallbackGrid.style.rowGap = `${FALLBACK_GAP}px`;
      fallbackGrid.style.setProperty(
        "--showcase-card-min",
        `${CARD_MIN_WIDTH}px`,
      );
      stubRect(fallbackGrid, 0, 100);
      document.body.append(fallbackGrid);

      expect(
        readGridGeometry(domTypeGuards.requireHTMLElement(fallbackGrid)),
      ).toStrictEqual({
        columns: EXPECTED_FALLBACK_COLUMNS,
        gap: FALLBACK_GAP,
      });

      const emptyGrid = document.createElement("div");
      document.body.append(emptyGrid);

      expect(
        readGridGeometry(domTypeGuards.requireHTMLElement(emptyGrid)).columns,
      ).toBe(FALLBACK_COLUMNS);

      trackGrid.remove();
      fallbackGrid.remove();
      emptyGrid.remove();
    },
  expectWindowViewportWithoutScroller =
    function expectWindowViewportWithoutScroller(): void {
      const parent = document.createElement("div"),
        grid = document.createElement("div");
      stubRect(grid, GRID_TOP, 200);
      parent.append(grid);
      document.body.append(parent);
      vi.stubGlobal("innerHeight", WINDOW_HEIGHT);
      vi.stubGlobal("scrollY", WINDOW_SCROLL);

      const viewport = readGridViewport(domTypeGuards.requireHTMLElement(grid));

      expect(viewport).toStrictEqual({
        clientHeight: WINDOW_HEIGHT,
        gridContentTop: GRID_TOP + WINDOW_SCROLL,
        localBottom: WINDOW_HEIGHT - GRID_TOP,
        localTop: -GRID_TOP,
        scrollTop: WINDOW_SCROLL,
        scroller: undefined,
      });

      vi.stubGlobal("innerHeight", 0);
      vi.stubGlobal("scrollY", 0);
      expect(
        readGridViewport(domTypeGuards.requireHTMLElement(grid)).clientHeight,
      ).toBe(FALLBACK_HEIGHT);

      parent.remove();
    },
  createScroller = function createScroller(): {
    readonly element: HTMLDivElement;
    readonly reads: () => { readonly writes: number };
  } {
    const element = document.createElement("div");
    let scrollTop = SCROLLER_TOP,
      writes = 0;
    Object.defineProperty(element, "scrollTop", {
      configurable: true,
      get: (): number => scrollTop,
      set: (value: number): void => {
        writes += 1;
        scrollTop = value;
      },
    });
    document.body.append(element);
    return {
      element,
      reads: (): { readonly writes: number } => ({ writes }),
    };
  },
  expectScrollBehavior = function expectScrollBehavior(): void {
    const gridUp = document.createElement("div");
    stubRect(gridUp, GRID_OFFSET_TOP, 1000);
    document.body.append(gridUp);
    const upScroller = createScroller();
    stubRect(upScroller.element, 0, SCROLLER_HEIGHT);

    scrollGridRow({
      grid: domTypeGuards.requireHTMLElement(gridUp),
      rowHeight: ROW_HEIGHT,
      rowTop: 0,
      scroller: domTypeGuards.requireHTMLElement(upScroller.element),
    });
    expect(upScroller.element.scrollTop).toBe(EXPECTED_SCROLL_UP_TOP);
    expect(upScroller.reads().writes).toBe(1);

    const gridVisible = document.createElement("div");
    stubRect(gridVisible, 0, 1000);
    document.body.append(gridVisible);
    const visibleScroller = createScroller();
    stubRect(visibleScroller.element, 0, SCROLLER_HEIGHT);

    scrollGridRow({
      grid: domTypeGuards.requireHTMLElement(gridVisible),
      rowHeight: ROW_HEIGHT,
      rowTop: 0,
      scroller: domTypeGuards.requireHTMLElement(visibleScroller.element),
    });
    expect(visibleScroller.element.scrollTop).toBe(SCROLLER_TOP);
    expect(visibleScroller.reads().writes).toBe(0);

    const noScrollerGrid = document.createElement("div"),
      rectSpy = vi.fn(() => makeRect(0, 100));
    Reflect.set(noScrollerGrid, "getBoundingClientRect", rectSpy);
    document.body.append(noScrollerGrid);

    scrollGridRow({
      grid: domTypeGuards.requireHTMLElement(noScrollerGrid),
      rowHeight: ROW_HEIGHT,
      rowTop: 0,
      scroller: undefined,
    });
    expect(rectSpy).not.toHaveBeenCalled();

    gridUp.remove();
    gridVisible.remove();
    noScrollerGrid.remove();
    upScroller.element.remove();
    visibleScroller.element.remove();
  };

describe("showcase grid measure coverage", () => {
  test("reads track geometry and falls back to card width", () => {
    expect.hasAssertions();

    expectTrackAndFallbackGeometry();
  });

  test("reads the window viewport when no scroll container exists", () => {
    expect.hasAssertions();

    expectWindowViewportWithoutScroller();
  });

  test("scrolls only when the target row leaves the visible range", () => {
    expect.hasAssertions();

    expectScrollBehavior();
  });
});
