import type { DragEvent as ReactDragEvent, RefObject } from "react";
import type { DragState } from "../components/NotesTableView";

interface UseTableDragScrollOptions {
  dragStateRef: RefObject<DragState>;
  tableScrollRef: RefObject<HTMLElement | null>;
  tableShellRef: RefObject<HTMLDivElement | null>;
}

// Dragging a row near the table's edges scrolls the rows under it. The rail at
// the card's top is chrome, not rows, so the top edge is read from the
// scrollport; the bottom stays on the shell because the bulk bar floats there.
export function useTableDragScroll({
  dragStateRef,
  tableScrollRef,
  tableShellRef,
}: UseTableDragScrollOptions) {
  return function autoScrollTableShell(event: ReactDragEvent<HTMLElement>) {
    const shell = tableShellRef.current;
    const scroller = tableScrollRef.current;

    if (!shell || !scroller || dragStateRef.current.draggedNoteId === null) {
      return;
    }

    const top = scroller.getBoundingClientRect().top;
    const bottom = shell.getBoundingClientRect().bottom;
    const threshold = 56;
    const maxStep = 24;

    if (event.clientY >= top && event.clientY < top + threshold) {
      const ratio = (top + threshold - event.clientY) / threshold;
      scroller.scrollTop -= Math.ceil(maxStep * Math.min(1, ratio));
    } else if (event.clientY > bottom - threshold) {
      const ratio = (event.clientY - (bottom - threshold)) / threshold;
      scroller.scrollTop += Math.ceil(maxStep * Math.min(1, ratio));
    }
  };
}
