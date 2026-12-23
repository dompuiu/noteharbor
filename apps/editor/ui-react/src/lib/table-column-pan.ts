// Shared constants and pure helpers for panning the Table screen's columns
// Horizontally. Mirrors the Viewer's Flutter table (notes_table_screen.dart):
// The horizontal scrollbar is hidden, so off-screen columns are reached by
// Dragging the table with the mouse or by pressing Left/Right.

// How far one Left/Right arrow press pans the table's hidden columns.
const COLUMN_SCROLL_STEP = 200,
  // Flutter arms a mouse pan after its "precise pointer" slop of 2 logical
  // Pixels, so the first couple of pixels of movement start the drag without
  // Turning an ordinary click into a pan.
  COLUMN_PAN_THRESHOLD_PX = 2,
  // Presses that must keep their own gesture instead of starting a column pan:
  // Filter fields keep text selection, and the reorder handle keeps its native
  // HTML5 drag. Every other surface (rows, header, sort buttons, links, tag
  // Chips) can be dragged to pan, matching the Flutter table.
  nonPanTargetSelector =
    "input, textarea, select, [contenteditable='true'], [draggable='true'], .drag-handle",
  // How far the table must pan before the pinned identity block shows its edge
  // Shadow. Sub-pixel offsets left over from a smooth scroll at rest must not
  // Paint a shadow, matching the prototype's 2px guard.
  COLUMN_PAN_SHADOW_THRESHOLD_PX = 2,
  isColumnPanTarget = function isColumnPanTarget(
    target: LockedEventTarget | null | undefined,
  ): boolean {
    return !(target instanceof Element && target.closest(nonPanTargetSelector));
  },
  finiteOrZero = function finiteOrZero(value: number): number {
    if (Number.isFinite(value)) {
      return value;
    }
    return 0;
  },
  finitePositiveOrZero = function finitePositiveOrZero(value: number): number {
    if (Number.isFinite(value) && value > 0) {
      return value;
    }
    return 0;
  },
  // Clamps a horizontal scroll target to the scroller's real range. Kept pure so
  // The drag handler and the arrow-key panner share one definition of how far
  // The table can actually scroll.
  clampColumnScrollLeft = function clampColumnScrollLeft(
    current: number,
    delta: number,
    max: number,
  ): number {
    const start = finiteOrZero(current),
      limit = finitePositiveOrZero(max),
      moved = start + finiteOrZero(delta);
    return Math.min(Math.max(moved, 0), limit);
  },
  // Where a drag lands: dragging the pointer right (positive dx) pulls the
  // Table back toward its start, so the scroll offset moves the other way.
  columnPanScrollLeft = function columnPanScrollLeft({
    startScrollLeft,
    startX,
    clientX,
    max,
  }: {
    readonly startScrollLeft: number;
    readonly startX: number;
    readonly clientX: number;
    readonly max: number;
  }): number {
    return clampColumnScrollLeft(startScrollLeft, -(clientX - startX), max);
  },
  isColumnPanShadowVisible = function isColumnPanShadowVisible(
    scrollLeft?: number,
  ): boolean {
    return Number(scrollLeft) > COLUMN_PAN_SHADOW_THRESHOLD_PX;
  },
  tableColumnPanModule = {
    COLUMN_PAN_THRESHOLD_PX,
    COLUMN_SCROLL_STEP,
    clampColumnScrollLeft,
    columnPanScrollLeft,
    isColumnPanShadowVisible,
    isColumnPanTarget,
  };

export default tableColumnPanModule;
