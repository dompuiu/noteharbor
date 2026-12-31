/* oxlint-disable eslint/capitalized-comments, typescript/prefer-readonly-parameter-types -- Drag scroll helpers read DOM references and drag state passed in by the view. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type TableViewTypes from "../types/table-view";

/* jscpd:ignore-start */
interface UseTableDragScrollOptions {
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const edgeScrollDelta = function edgeScrollDelta(
    clientY: number,
    top: number,
    bottom: number,
  ): number {
    const threshold = 56,
      maxStep = 24;
    if (clientY >= top && clientY < top + threshold) {
      const ratio = (top + threshold - clientY) / threshold;
      return -Math.ceil(maxStep * Math.min(1, ratio));
    }
    if (clientY > bottom - threshold) {
      const ratio = (clientY - (bottom - threshold)) / threshold;
      return Math.ceil(maxStep * Math.min(1, ratio));
    }
    return 0;
  },
  applyEdgeScroll = function applyEdgeScroll(
    scroller: LockedHTMLDivElement,
    delta: number,
  ): void {
    if (delta !== 0) {
      Reflect.set(scroller, "scrollTop", scroller.scrollTop + delta);
    }
  },
  // Dragging a row near the table's edges scrolls the rows under it. The rail
  // At the card's top is chrome, not rows, so the top edge is read from the
  // Scrollport; the bottom stays on the shell because the bulk bar floats there.
  resolveDragScrollTargets = function resolveDragScrollTargets(
    context: Readonly<UseTableDragScrollOptions>,
  ):
    | {
        readonly scroller: LockedHTMLDivElement;
        readonly shell: LockedHTMLDivElement;
      }
    | undefined {
    const shell = context.tableShellRef.current,
      scroller = context.tableScrollRef.current;
    if (
      !shell ||
      !scroller ||
      context.dragStateRef.current.draggedNoteId === undefined
    ) {
      return undefined;
    }
    return { scroller, shell };
  },
  /* jscpd:ignore-end */
  autoScrollTableShell = function autoScrollTableShell(
    context: Readonly<UseTableDragScrollOptions>,
    event: Readonly<{ readonly clientY: number }>,
  ): void {
    const target = resolveDragScrollTargets(context);
    if (!target) {
      return;
    }
    applyEdgeScroll(
      target.scroller,
      edgeScrollDelta(
        event.clientY,
        target.scroller.getBoundingClientRect().top,
        target.shell.getBoundingClientRect().bottom,
      ),
    );
  },
  useTableDragScroll = function useTableDragScroll(
    options: Readonly<UseTableDragScrollOptions>,
  ): (event: Readonly<{ readonly clientY: number }>) => void {
    return function handleDragScroll(
      event: Readonly<{ readonly clientY: number }>,
    ): void {
      autoScrollTableShell(options, event);
    };
  };

export default useTableDragScroll;
