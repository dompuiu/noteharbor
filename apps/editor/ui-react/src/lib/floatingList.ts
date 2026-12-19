// Placement for the Editor's floating option lists. The list opens below its
// field when it fits, flips above when the field sits near the bottom of the
// window, and always clamps its height to the space that remains so the menu
// can never be cropped by the viewport.
const LIST_GAP = 4;
const VIEWPORT_MARGIN = 8;

const FLOATING_LIST_MAX_HEIGHT = 220;
const OPTION_ROW_HEIGHT = 32;
const LIST_PADDING = 12;

// The natural height passed to `useFloatingList` by the tag and select fields.
export function estimatedListHeight(optionCount: number): number {
  return Math.max(1, optionCount) * OPTION_ROW_HEIGHT + LIST_PADDING;
}

export function floatingListLayout(
  anchor: Element,
  contentHeight = FLOATING_LIST_MAX_HEIGHT,
): {
  bottom?: number;
  left: number;
  maxHeight: number;
  top?: number;
  width: number;
} {
  const bounds = anchor.getBoundingClientRect();
  const { top } = bounds;
  const { bottom } = bounds;
  const width = Math.min(bounds.width, window.innerWidth - VIEWPORT_MARGIN * 2);
  const spaceBelow = window.innerHeight - bottom - LIST_GAP - VIEWPORT_MARGIN;
  const spaceAbove = top - LIST_GAP - VIEWPORT_MARGIN;
  const desired = Math.min(contentHeight, FLOATING_LIST_MAX_HEIGHT);
  const openUp = spaceBelow < desired && spaceAbove > spaceBelow;
  const maxHeight = Math.max(
    0,
    Math.min(FLOATING_LIST_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow),
  );
  const left = Math.min(
    Math.max(VIEWPORT_MARGIN, bounds.left),
    Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
  );

  return openUp
    ? {
        bottom: window.innerHeight - top + LIST_GAP,
        left,
        maxHeight,
        width,
      }
    : {
        left,
        maxHeight,
        top: bottom + LIST_GAP,
        width,
      };
}
