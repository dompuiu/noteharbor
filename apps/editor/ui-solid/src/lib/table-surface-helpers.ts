import type TableViewTypes from "../types/table-view";

const areAllRowsSelected = function areAllRowsSelected(
    notes: readonly { readonly id: number }[],
    selectedIds: Readonly<ReadonlySet<number>>,
  ): boolean {
    if (notes.length === 0 || selectedIds.size < notes.length) {
      return false;
    }
    return notes.every((note) => selectedIds.has(note.id));
  },
  dropPlacementFor = function dropPlacementFor(
    target: TableViewTypes.DragState["dropTarget"],
    noteId: number,
  ): TableViewTypes.DropPlacement | undefined {
    if (!target || target.noteId !== noteId) {
      return undefined;
    }
    return target.placement;
  },
  scrollContentClassName = function scrollContentClassName(
    isEmpty: boolean,
    hasBulk: boolean,
  ): string {
    const classes = ["table-scroll-content"];
    if (isEmpty) {
      classes.push(" is-empty-view");
    }
    if (hasBulk) {
      classes.push(" has-bulk-bar");
    }
    return classes.join("");
  },
  tableSurfaceHelpers = {
    areAllRowsSelected,
    dropPlacementFor,
    scrollContentClassName,
  };

export default tableSurfaceHelpers;
