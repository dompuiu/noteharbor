// Placement for the Editor's floating option lists. The list opens below its
// Field when it fits, flips above when the field sits near the bottom of the
// Window, and always clamps its height to the space that remains so the menu
// Can never be cropped by the viewport.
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
  floatingListLayout = function floatingListLayout(
    anchor: Element,
    contentHeight = FLOATING_LIST_MAX_HEIGHT,
  ): {
    bottom?: number;
    left: number;
    maxHeight: number;
    top?: number;
    width: number;
  } {
    const bounds = anchor.getBoundingClientRect(),
      { top } = bounds,
      { bottom } = bounds,
      width = Math.min(bounds.width, window.innerWidth - VIEWPORT_MARGIN * 2),
      spaceBelow = window.innerHeight - bottom - LIST_GAP - VIEWPORT_MARGIN,
      spaceAbove = top - LIST_GAP - VIEWPORT_MARGIN,
      desired = Math.min(contentHeight, FLOATING_LIST_MAX_HEIGHT),
      isOpenUp = spaceBelow < desired && spaceAbove > spaceBelow;
    let value;

    if (isOpenUp) {
      value = spaceAbove;
    } else {
      value = spaceBelow;
    }
    {
      const maxHeight = Math.max(0, Math.min(FLOATING_LIST_MAX_HEIGHT, value)),
        left = Math.min(
          Math.max(VIEWPORT_MARGIN, bounds.left),
          Math.max(
            VIEWPORT_MARGIN,
            window.innerWidth - width - VIEWPORT_MARGIN,
          ),
        );

      if (isOpenUp) {
        return {
          bottom: window.innerHeight - top + LIST_GAP,
          left,
          maxHeight,
          width,
        };
      }
      return {
        left,
        maxHeight,
        top: bottom + LIST_GAP,
        width,
      };
    }
  },
  floatingListModule = {
    estimatedListHeight,
    floatingListLayout,
  };

export default floatingListModule;
