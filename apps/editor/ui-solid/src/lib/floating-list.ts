interface ListMetrics {
  readonly anchorBounds: LockedDOMRect;
  readonly isUpward: boolean;
  readonly x: number;
  readonly maxHeight: number;
  readonly width: number;
}

interface ListPlacement {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

const GAP = 4,
  EDGE_MARGIN = 8,
  MAX_LIST_HEIGHT = 220,
  ROW_HEIGHT = 32,
  LIST_CHROME = 12,
  estimatedListHeight = function estimatedListHeight(
    optionCount: number,
  ): number {
    const rows = Math.max(1, optionCount);
    return rows * ROW_HEIGHT + LIST_CHROME;
  },
  clampLeft = function clampLeft(left: number, width: number): number {
    const maxLeft = Math.max(
      EDGE_MARGIN,
      window.innerWidth - width - EDGE_MARGIN,
    );
    return Math.min(Math.max(EDGE_MARGIN, left), maxLeft);
  },
  clampHeight = function clampHeight(
    isUpward: boolean,
    below: number,
    above: number,
  ): number {
    let available = below;
    if (isUpward) {
      available = above;
    }
    return Math.max(0, Math.min(MAX_LIST_HEIGHT, available));
  },
  listMetrics = function listMetrics(
    anchor: LockedElement,
    contentHeight: number,
  ): ListMetrics {
    const anchorBounds = anchor.getBoundingClientRect(),
      width = Math.min(anchorBounds.width, window.innerWidth - EDGE_MARGIN * 2),
      below = window.innerHeight - anchorBounds.bottom - GAP - EDGE_MARGIN,
      above = anchorBounds.top - GAP - EDGE_MARGIN,
      wanted = Math.min(contentHeight, MAX_LIST_HEIGHT),
      isUpward = below < wanted && above > below;

    return {
      anchorBounds,
      isUpward,
      maxHeight: clampHeight(isUpward, below, above),
      width,
      x: clampLeft(anchorBounds.left, width),
    };
  },
  placementAbove = function placementAbove(
    metrics: ListMetrics,
  ): ListPlacement {
    return {
      bottom: window.innerHeight - metrics.anchorBounds.top + GAP,
      left: metrics.x,
      maxHeight: metrics.maxHeight,
      width: metrics.width,
    };
  },
  placementBelow = function placementBelow(
    metrics: ListMetrics,
  ): ListPlacement {
    return {
      left: metrics.x,
      maxHeight: metrics.maxHeight,
      top: metrics.anchorBounds.bottom + GAP,
      width: metrics.width,
    };
  },
  floatingListLayout = function floatingListLayout(
    anchor: LockedElement,
    contentHeight = MAX_LIST_HEIGHT,
  ): ListPlacement {
    const metrics = listMetrics(anchor, contentHeight);

    if (metrics.isUpward) {
      return placementAbove(metrics);
    }
    return placementBelow(metrics);
  },
  floatingListModule = {
    estimatedListHeight,
    floatingListLayout,
  };

export default floatingListModule;
