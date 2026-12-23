import type TableViewTypes from "../types/table-view";

interface UseTableDragScrollOptions {
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableShellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

// Dragging a row near the table's edges scrolls the rows under it. The rail at
// The card's top is chrome, not rows, so the top edge is read from the
// Scrollport; the bottom stays on the shell because the bulk bar floats there.
const useTableDragScroll = function useTableDragScroll({
  dragStateRef,
  tableScrollRef,
  tableShellRef,
}: UseTableDragScrollOptions) {
  return function autoScrollTableShell(
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
    const shell = tableShellRef.current,
      scroller = tableScrollRef.current;

    if (
      !shell ||
      !scroller ||
      dragStateRef.current.draggedNoteId === undefined
    ) {
      return;
    }

    {
      const { top } = scroller.getBoundingClientRect(),
        { bottom } = shell.getBoundingClientRect(),
        threshold = 56,
        maxStep = 24;

      if (event.clientY >= top && event.clientY < top + threshold) {
        const ratio = (top + threshold - event.clientY) / threshold;
        Reflect.set(
          scroller,
          "scrollTop",
          scroller.scrollTop - Math.ceil(maxStep * Math.min(1, ratio)),
        );
      } else if (event.clientY > bottom - threshold) {
        const ratio = (event.clientY - (bottom - threshold)) / threshold;
        Reflect.set(
          scroller,
          "scrollTop",
          scroller.scrollTop + Math.ceil(maxStep * Math.min(1, ratio)),
        );
      }
    }
  };
};

export default useTableDragScroll;
