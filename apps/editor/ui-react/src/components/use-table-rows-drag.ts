import { useEffect, useRef, useState } from "react";
import type TableViewTypes from "../types/table-view";
import tableRowsDragModelModule from "./use-table-rows-drag-model";

interface DragProperties {
  readonly canReorder: boolean;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
}

interface TableRowsDragOptions extends DragProperties {
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
}

interface TableRowsDragResult {
  readonly drag: TableViewTypes.DragState;
  readonly dragHandlers: ReturnType<
    typeof tableRowsDragModelModule.useDragHandlers
  >;
}

const { useDragHandlers } = tableRowsDragModelModule,
  createEmptyDragState =
    function createEmptyDragState(): TableViewTypes.DragState {
      return { draggedNoteId: undefined, dropTarget: undefined };
    },
  useLatestDragProperties = function useLatestDragProperties(
    options: DragProperties,
  ): { readonly current: DragProperties } {
    const latestReference = useRef<DragProperties>({
      canReorder: options.canReorder,
      onReorder: options.onReorder,
      rowElementFor: options.rowElementFor,
    });
    useEffect(() => {
      latestReference.current = {
        canReorder: options.canReorder,
        onReorder: options.onReorder,
        rowElementFor: options.rowElementFor,
      };
    });
    return latestReference;
  },
  useTableRowsDrag = function useTableRowsDrag(
    options: TableRowsDragOptions,
  ): TableRowsDragResult {
    const [drag, setDrag] =
        useState<TableViewTypes.DragState>(createEmptyDragState),
      dragPreviewReference = useRef<HTMLTableElement | undefined>(undefined),
      latestPropertiesReference = useLatestDragProperties(options),
      dragHandlers = useDragHandlers({
        dragPreviewReference,
        dragStateRef: options.dragStateRef,
        latestPropertiesReference,
        setDrag,
      });
    return { drag, dragHandlers };
  };

export default useTableRowsDrag;
