/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, unicorn-js/no-adjacent-block-comments -- The showcase-grid-measure module keeps the ported React structure, viewport cache, and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
// DOM measurements for the virtualized Showcase grid. The browser still lays
// Out the real CSS grid; these helpers only read its scroll viewport, resolved
// Column track count, and the row heights of the cards currently mounted.

/* jscpd:ignore-start */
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

interface CachedViewport {
  readonly gridContentTop: number;
  readonly height: number;
  readonly scroller: LockedHTMLElement | undefined;
}

const {
    DEFAULT_COLUMNS: DEFAULT_COLUMNSSolid,
    /* jscpd:ignore-end */
    DEFAULT_GAP: DEFAULT_GAPSolid,
    parseCssPixels: parseCssPixelsSolid,
    parseGridColumnCount: parseGridColumnCountSolid,
  } = showcaseGridMetricsModule,
  DEFAULT_CARD_MIN_WIDTHSolid = 200,
  FALLBACK_VIEWPORT_HEIGHTSolid = 768,
  SCROLL_EDGE_PADDINGSolid = 16,
  positiveOrSolid = function positiveOrSolid(
    valueSolid: number,
    fallbackSolid: number,
  ): number {
    if (valueSolid > 0) {
      return valueSolid;
    }
    return fallbackSolid;
  },
  findGridScrollerSolid = function findGridScrollerSolid(
    lockedGridSolid: LockedHTMLElement,
  ): LockedHTMLElement | undefined {
    const gridSolid = domTypeGuards.requireHTMLElement(lockedGridSolid),
      bodyScrollerSolid = gridSolid.closest(".screen-body");
    // The showcase body is the scroll container by class. Returning it
    // Directly skips getComputedStyle calls that force layout on mount.
    if (bodyScrollerSolid instanceof HTMLElement) {
      return bodyScrollerSolid;
    }
    let nodeSolid = gridSolid.parentElement;

    while (nodeSolid && nodeSolid !== document.body) {
      const styleSolid = getComputedStyle(nodeSolid);
      if (
        (styleSolid.overflowY === "auto" ||
          styleSolid.overflowY === "scroll") &&
        (nodeSolid.scrollHeight > nodeSolid.clientHeight ||
          nodeSolid.classList.contains("screen-body"))
      ) {
        return nodeSolid;
      }
      nodeSolid = nodeSolid.parentElement;
    }
    return undefined;
  },
  fallbackColumnsForSolid = function fallbackColumnsForSolid(
    optionsSolid: Readonly<GeometryOptions>,
  ): number {
    const boundsSolid = optionsSolid.grid.getBoundingClientRect(),
      widthSolid = positiveOrSolid(
        optionsSolid.grid.clientWidth,
        boundsSolid.width,
      );
    if (widthSolid <= 0) {
      return DEFAULT_COLUMNSSolid;
    }
    return Math.max(
      1,
      Math.floor(
        (widthSolid + optionsSolid.gap) /
          (optionsSolid.minCardWidth + optionsSolid.gap),
      ),
    );
  },
  fallbackGeometryForSolid = function fallbackGeometryForSolid(
    lockedGridSolid: LockedHTMLElement,
    gapSolid: number,
    styleSolid: LockedCSSStyleDeclaration,
  ): GridGeometry {
    return {
      columns: fallbackColumnsForSolid({
        gap: gapSolid,
        grid: lockedGridSolid,
        minCardWidth: parseCssPixelsSolid(
          styleSolid.getPropertyValue("--showcase-card-min"),
          DEFAULT_CARD_MIN_WIDTHSolid,
        ),
      }),
      gap: gapSolid,
    };
  },
  readGridGeometrySolid = function readGridGeometrySolid(
    lockedGridSolid: LockedHTMLElement,
  ): GridGeometry {
    const gridSolid = domTypeGuards.requireHTMLElement(lockedGridSolid),
      styleSolid = getComputedStyle(gridSolid),
      gapSolid = parseCssPixelsSolid(styleSolid.rowGap, DEFAULT_GAPSolid),
      columnCountSolid = parseGridColumnCountSolid(
        styleSolid.gridTemplateColumns,
      );
    if (columnCountSolid > 0) {
      return { columns: columnCountSolid, gap: gapSolid };
    }
    return fallbackGeometryForSolid(lockedGridSolid, gapSolid, styleSolid);
  },
  readWindowViewportSolid = function readWindowViewportSolid(
    boundsSolid: LockedDOMRect,
  ): GridViewport {
    const heightSolid = positiveOrSolid(
        innerHeight,
        FALLBACK_VIEWPORT_HEIGHTSolid,
      ),
      scrollTopSolid = scrollY;
    return {
      clientHeight: heightSolid,
      gridContentTop: boundsSolid.top + scrollTopSolid,
      localBottom: heightSolid - boundsSolid.top,
      localTop: -boundsSolid.top,
      scrollTop: scrollTopSolid,
      scroller: undefined,
    };
  },
  viewportCacheSolid = new WeakMap<LockedHTMLElement, CachedViewport>(),
  viewportScrollTopSolid = function viewportScrollTopSolid(
    scrollerSolid: LockedHTMLElement | undefined,
  ): number {
    if (scrollerSolid) {
      return scrollerSolid.scrollTop;
    }
    return scrollY;
  },
  buildCachedViewportSolid = function buildCachedViewportSolid(
    cachedSolid: Readonly<CachedViewport>,
    scrollerSolid: LockedHTMLElement | undefined,
  ): GridViewport {
    const scrollTopSolid = viewportScrollTopSolid(scrollerSolid),
      localTopSolid = scrollTopSolid - cachedSolid.gridContentTop;
    return {
      clientHeight: cachedSolid.height,
      gridContentTop: cachedSolid.gridContentTop,
      localBottom: cachedSolid.height + localTopSolid,
      localTop: localTopSolid,
      scrollTop: scrollTopSolid,
      scroller: scrollerSolid,
    };
  },
  readFreshScrollerViewportSolid = function readFreshScrollerViewportSolid(
    gridBoundsSolid: LockedDOMRect,
    scrollerSolid: LockedHTMLElement,
  ): GridViewport {
    const boundsSolid = scrollerSolid.getBoundingClientRect(),
      heightSolid = positiveOrSolid(
        boundsSolid.height,
        scrollerSolid.clientHeight,
      ),
      scrollTopSolid = scrollerSolid.scrollTop,
      gridContentTopSolid =
        gridBoundsSolid.top - boundsSolid.top + scrollTopSolid,
      localTopSolid = scrollTopSolid - gridContentTopSolid;
    return {
      clientHeight: heightSolid,
      gridContentTop: gridContentTopSolid,
      localBottom: heightSolid + localTopSolid,
      localTop: localTopSolid,
      scrollTop: scrollTopSolid,
      scroller: scrollerSolid,
    };
  },
  readFreshGridViewportSolid = function readFreshGridViewportSolid(
    gridSolid: LockedHTMLElement,
    scrollerSolid: LockedHTMLElement | undefined,
  ): GridViewport {
    const gridBoundsSolid = gridSolid.getBoundingClientRect();
    if (scrollerSolid) {
      return readFreshScrollerViewportSolid(gridBoundsSolid, scrollerSolid);
    }
    return readWindowViewportSolid(gridBoundsSolid);
  },
  cachedViewportForSolid = function cachedViewportForSolid(
    gridSolid: LockedHTMLElement,
    shouldUseCacheSolid: boolean,
  ): CachedViewport | undefined {
    if (shouldUseCacheSolid) {
      return viewportCacheSolid.get(gridSolid);
    }
    return undefined;
  },
  storeFreshGridViewportSolid = function storeFreshGridViewportSolid(
    gridSolid: LockedHTMLElement,
    scrollerSolid: LockedHTMLElement | undefined,
  ): GridViewport {
    const viewportSolid = readFreshGridViewportSolid(gridSolid, scrollerSolid);
    viewportCacheSolid.set(gridSolid, {
      gridContentTop: viewportSolid.gridContentTop,
      height: viewportSolid.clientHeight,
      scroller: viewportSolid.scroller,
    });
    return viewportSolid;
  },
  readGridViewportSolid = function readGridViewportSolid(
    lockedGridSolid: LockedHTMLElement,
    cachedScrollerSolid?: LockedHTMLElement,
    shouldUseCacheSolid = false,
  ): GridViewport {
    const gridSolid = domTypeGuards.requireHTMLElement(lockedGridSolid),
      scrollerSolid =
        cachedScrollerSolid ?? findGridScrollerSolid(lockedGridSolid),
      cachedSolid = cachedViewportForSolid(gridSolid, shouldUseCacheSolid);
    if (cachedSolid !== undefined && cachedSolid.scroller === scrollerSolid) {
      return buildCachedViewportSolid(cachedSolid, scrollerSolid);
    }
    return storeFreshGridViewportSolid(gridSolid, scrollerSolid);
  },
  nextScrollTopForSolid = function nextScrollTopForSolid(
    optionsSolid: Readonly<ScrollMeasurements>,
  ): number {
    let nextSolid = optionsSolid.visibleTop;
    if (optionsSolid.targetTop < optionsSolid.visibleTop) {
      nextSolid = optionsSolid.targetTop - SCROLL_EDGE_PADDINGSolid;
    } else if (optionsSolid.targetBottom > optionsSolid.visibleBottom) {
      nextSolid =
        optionsSolid.targetBottom -
        optionsSolid.height +
        SCROLL_EDGE_PADDINGSolid;
    }
    return Math.max(0, nextSolid);
  },
  scrollOriginForSolid = function scrollOriginForSolid(
    optionsSolid: Readonly<ScrollTargetOptions>,
    scrollerSolid: LockedHTMLElement,
  ): ScrollOrigin {
    const gridSolid = domTypeGuards.requireHTMLElement(optionsSolid.grid),
      scrollElementSolid = domTypeGuards.requireHTMLElement(scrollerSolid),
      gridBoundsSolid = gridSolid.getBoundingClientRect(),
      boundsSolid = scrollElementSolid.getBoundingClientRect(),
      heightSolid = positiveOrSolid(
        boundsSolid.height,
        scrollElementSolid.clientHeight,
      ),
      visibleTopSolid = scrollElementSolid.scrollTop;
    return {
      gridTop: gridBoundsSolid.top - boundsSolid.top + visibleTopSolid,
      height: heightSolid,
      visibleTop: visibleTopSolid,
    };
  },
  scrollMeasurementsForSolid = function scrollMeasurementsForSolid(
    optionsSolid: Readonly<ScrollTargetOptions>,
    scrollerSolid: LockedHTMLElement,
  ): ScrollMeasurements {
    const originSolid = scrollOriginForSolid(optionsSolid, scrollerSolid),
      targetTopSolid = originSolid.gridTop + optionsSolid.rowTop,
      targetBottomSolid = targetTopSolid + optionsSolid.rowHeight;
    return {
      height: originSolid.height,
      targetBottom: targetBottomSolid,
      targetTop: targetTopSolid,
      visibleBottom: originSolid.visibleTop + originSolid.height,
      visibleTop: originSolid.visibleTop,
    };
  },
  scrollTopForOptionsSolid = function scrollTopForOptionsSolid(
    optionsSolid: Readonly<ScrollTargetOptions>,
  ): number | undefined {
    if (!optionsSolid.scroller) {
      return undefined;
    }
    const measurementsSolid = scrollMeasurementsForSolid(
        optionsSolid,
        optionsSolid.scroller,
      ),
      nextScrollTopSolid = nextScrollTopForSolid(measurementsSolid);
    if (nextScrollTopSolid === measurementsSolid.visibleTop) {
      return undefined;
    }
    return nextScrollTopSolid;
  },
  scrollGridRowSolid = function scrollGridRowSolid(
    optionsSolid: Readonly<ScrollTargetOptions>,
  ): void {
    const nextScrollTopSolid = scrollTopForOptionsSolid(optionsSolid);
    if (
      optionsSolid.scroller !== undefined &&
      nextScrollTopSolid !== undefined
    ) {
      domTypeGuards.requireHTMLElement(optionsSolid.scroller).scrollTop =
        nextScrollTopSolid;
    }
  },
  showcaseGridMeasureModuleSolid = {
    findGridScroller: findGridScrollerSolid,
    readGridGeometry: readGridGeometrySolid,
    readGridViewport: readGridViewportSolid,
    scrollGridRow: scrollGridRowSolid,
  };

export default showcaseGridMeasureModuleSolid;
