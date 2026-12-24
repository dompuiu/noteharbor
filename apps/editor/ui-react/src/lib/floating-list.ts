// Placement for the Editor's floating option lists. The list opens below its
// Field when it fits, flips above when the field sits near the bottom of the
// Window, and always clamps its height to the space that remains so the menu
// Can never be cropped by the viewport.
interface FloatingListMetrics {
  readonly bounds: LockedDOMRect;
  readonly isOpenUp: boolean;
  readonly left: number;
  readonly maxHeight: number;
  readonly width: number;
}

interface FloatingListPlacement {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

const LIST_GAP = 4,
  VIEWPORT_MARGIN = 8,
  FLOATING_LIST_MAX_HEIGHT = 220,
  OPTION_ROW_HEIGHT = 32,
  LIST_PADDING = 12,
  // The natural height passed to `useFloatingList` by the tag and select fields.
  estimatedListHeight = function estimatedListHeight(
    optionCount: number,
  ): number {
    return Math.max(1, optionCount) * OPTION_ROW_HEIGHT + LIST_PADDING;
  },
  getFloatingListLeft = function getFloatingListLeft(
    left: number,
    width: number,
  ): number {
    return Math.min(
      Math.max(VIEWPORT_MARGIN, left),
      Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
    );
  },
  getFloatingListMaxHeight = function getFloatingListMaxHeight(
    isOpenUp: boolean,
    spaceBelow: number,
    spaceAbove: number,
  ): number {
    if (isOpenUp) {
      return Math.max(0, Math.min(FLOATING_LIST_MAX_HEIGHT, spaceAbove));
    }
    return Math.max(0, Math.min(FLOATING_LIST_MAX_HEIGHT, spaceBelow));
  },
  getFloatingListMetrics = function getFloatingListMetrics(
    anchor: LockedElement,
    contentHeight: number,
  ): FloatingListMetrics {
    const bounds = anchor.getBoundingClientRect(),
      width = Math.min(bounds.width, window.innerWidth - VIEWPORT_MARGIN * 2),
      spaceBelow =
        window.innerHeight - bounds.bottom - LIST_GAP - VIEWPORT_MARGIN,
      spaceAbove = bounds.top - LIST_GAP - VIEWPORT_MARGIN,
      desired = Math.min(contentHeight, FLOATING_LIST_MAX_HEIGHT),
      isOpenUp = spaceBelow < desired && spaceAbove > spaceBelow;

    return {
      bounds,
      isOpenUp,
      left: getFloatingListLeft(bounds.left, width),
      maxHeight: getFloatingListMaxHeight(isOpenUp, spaceBelow, spaceAbove),
      width,
    };
  },
  getFloatingListOpenUpPlacement = function getFloatingListOpenUpPlacement(
    metrics: FloatingListMetrics,
  ): FloatingListPlacement {
    return {
      bottom: window.innerHeight - metrics.bounds.top + LIST_GAP,
      left: metrics.left,
      maxHeight: metrics.maxHeight,
      width: metrics.width,
    };
  },
  getFloatingListOpenDownPlacement = function getFloatingListOpenDownPlacement(
    metrics: FloatingListMetrics,
  ): FloatingListPlacement {
    return {
      left: metrics.left,
      maxHeight: metrics.maxHeight,
      top: metrics.bounds.bottom + LIST_GAP,
      width: metrics.width,
    };
  },
  floatingListLayout = function floatingListLayout(
    anchor: LockedElement,
    contentHeight = FLOATING_LIST_MAX_HEIGHT,
  ): FloatingListPlacement {
    const metrics = getFloatingListMetrics(anchor, contentHeight);

    if (metrics.isOpenUp) {
      return getFloatingListOpenUpPlacement(metrics);
    }
    return getFloatingListOpenDownPlacement(metrics);
  },
  floatingListModule = {
    estimatedListHeight,
    floatingListLayout,
  };

export default floatingListModule;
