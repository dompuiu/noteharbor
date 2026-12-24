import type TableViewTypes from "../types/table-view";

interface UseTableDragScrollOptions {
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLElement | null>;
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
  // Dragging a row near the table's edges scrolls the rows under it. The rail at
  // The card's top is chrome, not rows, so the top edge is read from the
  // Scrollport; the bottom stays on the shell because the bulk bar floats there.
  resolveDragScrollTargets = function resolveDragScrollTargets(
    context: UseTableDragScrollOptions,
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
  autoScrollTableShell = function autoScrollTableShell(
    context: UseTableDragScrollOptions,
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
    const target = resolveDragScrollTargets(context);
    if (!target) {
      return;
    }
    {
      const delta = edgeScrollDelta(
        event.clientY,
        target.scroller.getBoundingClientRect().top,
        target.shell.getBoundingClientRect().bottom,
      );
      applyEdgeScroll(target.scroller, delta);
    }
  },
  useTableDragScroll = function useTableDragScroll(
    options: UseTableDragScrollOptions,
  ): (event: LockedReactDragEvent<LockedHTMLElement>) => void {
    return function handleDragScroll(
      event: LockedReactDragEvent<LockedHTMLElement>,
    ): void {
      autoScrollTableShell(options, event);
    };
  };

export default useTableDragScroll;
