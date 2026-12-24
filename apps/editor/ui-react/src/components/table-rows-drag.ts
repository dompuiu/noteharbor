import type TableViewTypes from "../types/table-view";

const placementForEvent = function placementForEvent(
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
    row: LockedHTMLTableRowElement,
  ): TableViewTypes.DropPlacement {
    const bounds = row.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) {
      return "before";
    }
    return "after";
  },
  dropPlacementFor = function dropPlacementFor(
    dropTarget: TableViewTypes.DragState["dropTarget"],
    noteId: number,
  ): TableViewTypes.DropPlacement | undefined {
    if (dropTarget?.noteId === noteId) {
      return dropTarget.placement;
    }
    return undefined;
  },
  prepareDragPreview = function prepareDragPreview(
    row: LockedHTMLTableRowElement,
  ): HTMLTableElement {
    // A cloned <tr> only lays out inside a table, and its <colgroup>
    // Carries the column widths the real row was painted with. Wrap both
    // So the drag image keeps the row's geometry.
    const preview = document.createElement("table"),
      sourceColumns = row.closest("table")?.querySelector("colgroup");

    preview.classList.add("table-drag-preview");
    preview.setAttribute("aria-hidden", "true");
    preview.style.width = `${row.getBoundingClientRect().width}px`;

    if (sourceColumns) {
      preview.append(sourceColumns.cloneNode(true));
    }
    return preview;
  },
  createDragPreview = function createDragPreview(
    row: LockedHTMLTableRowElement,
  ): HTMLTableElement {
    const preview = prepareDragPreview(row);
    preview.createTBody().append(row.cloneNode(true));
    document.body.append(preview);
    return preview;
  },
  tableRowsDragModule = {
    createDragPreview,
    dropPlacementFor,
    placementForEvent,
  };

export default tableRowsDragModule;
