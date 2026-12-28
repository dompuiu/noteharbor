import type TableViewTypes from "../types/table-view";

const dropPlacementFor = function dropPlacementFor(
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
  tableSurfaceHelpers = { dropPlacementFor, scrollContentClassName };

export default tableSurfaceHelpers;
