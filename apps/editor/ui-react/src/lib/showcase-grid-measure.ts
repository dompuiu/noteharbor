// DOM measurements for the virtualized Showcase grid. The browser still lays
// Out the real CSS grid; these helpers only read its scroll viewport, resolved
// Column track count, and the row heights of the cards currently mounted.

import type ShowcaseGridLayoutTypes from "./showcase-grid-layout-types";
import domTypeGuards from "./dom-guards";
import showcaseGridMetricsModule from "./showcase-grid-metrics";

type GridGeometry = ShowcaseGridLayoutTypes["GridGeometry"];
type GridViewport = ShowcaseGridLayoutTypes["GridViewport"];

interface GeometryOptions {
  readonly gap: number;
  readonly grid: LockedHTMLElement;
  readonly minCardWidth: number;
}

interface ScrollTargetOptions {
  readonly grid: LockedHTMLElement;
  readonly rowHeight: number;
  readonly rowTop: number;
  readonly scroller: LockedHTMLElement | undefined;
}

interface ScrollMeasurements {
  readonly height: number;
  readonly targetBottom: number;
  readonly targetTop: number;
  readonly visibleBottom: number;
  readonly visibleTop: number;
}

interface ScrollOrigin {
  readonly gridTop: number;
  readonly height: number;
  readonly visibleTop: number;
}

const { DEFAULT_COLUMNS, DEFAULT_GAP, parseCssPixels, parseGridColumnCount } =
    showcaseGridMetricsModule,
  DEFAULT_CARD_MIN_WIDTH = 200,
  FALLBACK_VIEWPORT_HEIGHT = 768,
  SCROLL_EDGE_PADDING = 16,
  positiveOr = function positiveOr(value: number, fallback: number): number {
    if (value > 0) {
      return value;
    }
    return fallback;
  },
  findGridScroller = function findGridScroller(
    lockedGrid: LockedHTMLElement,
  ): LockedHTMLElement | undefined {
    const grid = domTypeGuards.requireHTMLElement(lockedGrid);
    let node = grid.parentElement;

    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      if (
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        (node.scrollHeight > node.clientHeight ||
          node.classList.contains("screen-body"))
      ) {
        return node;
      }
      node = node.parentElement;
    }
    return undefined;
  },
  fallbackColumnsFor = function fallbackColumnsFor(
    options: Readonly<GeometryOptions>,
  ): number {
    const bounds = options.grid.getBoundingClientRect(),
      width = positiveOr(options.grid.clientWidth, bounds.width);
    if (width <= 0) {
      return DEFAULT_COLUMNS;
    }
    return Math.max(
      1,
      Math.floor((width + options.gap) / (options.minCardWidth + options.gap)),
    );
  },
  fallbackGeometryFor = function fallbackGeometryFor(
    lockedGrid: LockedHTMLElement,
    gap: number,
    style: LockedCSSStyleDeclaration,
  ): GridGeometry {
    return {
      columns: fallbackColumnsFor({
        gap,
        grid: lockedGrid,
        minCardWidth: parseCssPixels(
          style.getPropertyValue("--showcase-card-min"),
          DEFAULT_CARD_MIN_WIDTH,
        ),
      }),
      gap,
    };
  },
  readGridGeometry = function readGridGeometry(
    lockedGrid: LockedHTMLElement,
  ): GridGeometry {
    const grid = domTypeGuards.requireHTMLElement(lockedGrid),
      style = getComputedStyle(grid),
      gap = parseCssPixels(style.rowGap, DEFAULT_GAP),
      columnCount = parseGridColumnCount(style.gridTemplateColumns);
    if (columnCount > 0) {
      return { columns: columnCount, gap };
    }
    return fallbackGeometryFor(lockedGrid, gap, style);
  },
  readWindowViewport = function readWindowViewport(
    bounds: LockedDOMRect,
  ): GridViewport {
    const height = positiveOr(innerHeight, FALLBACK_VIEWPORT_HEIGHT),
      scrollTop = scrollY;
    return {
      clientHeight: height,
      gridContentTop: bounds.top + scrollTop,
      localBottom: height - bounds.top,
      localTop: -bounds.top,
      scrollTop,
      scroller: undefined,
    };
  },
  viewportBottomFor = function viewportBottomFor(
    bounds: LockedDOMRect,
    height: number,
  ): number {
    if (bounds.height > 0) {
      return bounds.bottom;
    }
    return bounds.top + height;
  },
  scrollerViewportFor = function scrollerViewportFor(
    gridBounds: LockedDOMRect,
    scroller: LockedHTMLElement,
  ): GridViewport {
    const element = domTypeGuards.requireHTMLElement(scroller),
      bounds = element.getBoundingClientRect(),
      height = positiveOr(bounds.height, element.clientHeight);
    return {
      clientHeight: height,
      gridContentTop: gridBounds.top - bounds.top + element.scrollTop,
      localBottom: viewportBottomFor(bounds, height) - gridBounds.top,
      localTop: bounds.top - gridBounds.top,
      scrollTop: element.scrollTop,
      scroller,
    };
  },
  readGridViewport = function readGridViewport(
    lockedGrid: LockedHTMLElement,
    cachedScroller?: LockedHTMLElement,
  ): GridViewport {
    const grid = domTypeGuards.requireHTMLElement(lockedGrid),
      gridBounds = grid.getBoundingClientRect(),
      scroller = cachedScroller ?? findGridScroller(lockedGrid);
    if (!scroller) {
      return readWindowViewport(gridBounds);
    }
    return scrollerViewportFor(gridBounds, scroller);
  },
  nextScrollTopFor = function nextScrollTopFor(
    options: Readonly<ScrollMeasurements>,
  ): number {
    let next = options.visibleTop;
    if (options.targetTop < options.visibleTop) {
      next = options.targetTop - SCROLL_EDGE_PADDING;
    } else if (options.targetBottom > options.visibleBottom) {
      next = options.targetBottom - options.height + SCROLL_EDGE_PADDING;
    }
    return Math.max(0, next);
  },
  scrollOriginFor = function scrollOriginFor(
    options: Readonly<ScrollTargetOptions>,
    scroller: LockedHTMLElement,
  ): ScrollOrigin {
    const grid = domTypeGuards.requireHTMLElement(options.grid),
      scrollElement = domTypeGuards.requireHTMLElement(scroller),
      gridBounds = grid.getBoundingClientRect(),
      bounds = scrollElement.getBoundingClientRect(),
      height = positiveOr(bounds.height, scrollElement.clientHeight),
      visibleTop = scrollElement.scrollTop;
    return {
      gridTop: gridBounds.top - bounds.top + visibleTop,
      height,
      visibleTop,
    };
  },
  scrollMeasurementsFor = function scrollMeasurementsFor(
    options: Readonly<ScrollTargetOptions>,
    scroller: LockedHTMLElement,
  ): ScrollMeasurements {
    const origin = scrollOriginFor(options, scroller),
      targetTop = origin.gridTop + options.rowTop,
      targetBottom = targetTop + options.rowHeight;
    return {
      height: origin.height,
      targetBottom,
      targetTop,
      visibleBottom: origin.visibleTop + origin.height,
      visibleTop: origin.visibleTop,
    };
  },
  scrollTopForOptions = function scrollTopForOptions(
    options: Readonly<ScrollTargetOptions>,
  ): number | undefined {
    if (!options.scroller) {
      return undefined;
    }
    const measurements = scrollMeasurementsFor(options, options.scroller),
      nextScrollTop = nextScrollTopFor(measurements);
    if (nextScrollTop === measurements.visibleTop) {
      return undefined;
    }
    return nextScrollTop;
  },
  scrollGridRow = function scrollGridRow(
    options: Readonly<ScrollTargetOptions>,
  ): void {
    const nextScrollTop = scrollTopForOptions(options);
    if (options.scroller !== undefined && nextScrollTop !== undefined) {
      domTypeGuards.requireHTMLElement(options.scroller).scrollTop =
        nextScrollTop;
    }
  },
  showcaseGridMeasureModule = {
    readGridGeometry,
    readGridViewport,
    scrollGridRow,
  };

export default showcaseGridMeasureModule;
