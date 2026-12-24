import { type Dispatch, type SetStateAction, useMemo } from "react";
import type TableViewTypes from "../types/table-view";
import actionsModule from "./use-table-rows-drag-actions";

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

interface DragHandlerInput {
  readonly dragPreviewReference: {
    readonly current: LockedHTMLTableElement | undefined;
  };
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly latestPropertiesReference: { readonly current: DragProperties };
  readonly setDrag: Dispatch<SetStateAction<TableViewTypes.DragState>>;
}

interface DragBodyHandlers {
  readonly onDragOver: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly onDrop: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
}

interface DragHandlersResult {
  readonly body: DragBodyHandlers;
  readonly row: TableViewTypes.DragRowHandlers;
}

const {
    bodyDragOver,
    bodyDrop,
    clearDrag,
    rowDragLeave,
    rowDragOver,
    rowDrop,
    startDrag,
  } = actionsModule,
  useBodyDragHandlers = function useBodyDragHandlers(
    input: DragHandlerInput,
  ): DragBodyHandlers {
    return useMemo(() => {
      const returnValue: DragBodyHandlers = {
        onDragOver: (event): void => {
          bodyDragOver(input, event);
        },
        onDrop: (event): void => {
          bodyDrop(input, event);
        },
      };
      return returnValue;
    }, [input]);
  },
  useRowDragSourceHandlers = function useRowDragSourceHandlers(
    input: DragHandlerInput,
  ): Pick<TableViewTypes.DragRowHandlers, "onDragEnd" | "onDragStart"> {
    return useMemo(() => {
      const returnValue: Pick<
        TableViewTypes.DragRowHandlers,
        "onDragEnd" | "onDragStart"
      > = {
        onDragEnd: (): void => {
          clearDrag(input);
        },
        onDragStart: (note, event): void => {
          startDrag(input, note, event);
        },
      };
      return returnValue;
    }, [input]);
  },
  useRowDragOverHandler = function useRowDragOverHandler(
    input: DragHandlerInput,
  ): Pick<TableViewTypes.DragRowHandlers, "onRowDragOver"> {
    return useMemo(() => {
      const returnValue: Pick<TableViewTypes.DragRowHandlers, "onRowDragOver"> =
        {
          onRowDragOver: (note, event): void => {
            rowDragOver(input, note, event);
          },
        };
      return returnValue;
    }, [input]);
  },
  useRowDropHandlers = function useRowDropHandlers(
    input: DragHandlerInput,
  ): Pick<TableViewTypes.DragRowHandlers, "onRowDragLeave" | "onRowDrop"> {
    return useMemo(() => {
      const returnValue: Pick<
        TableViewTypes.DragRowHandlers,
        "onRowDragLeave" | "onRowDrop"
      > = {
        onRowDragLeave: (note, event): void => {
          rowDragLeave(input, note, event);
        },
        onRowDrop: (note, event): void => {
          rowDrop(input, note, event);
        },
      };
      return returnValue;
    }, [input]);
  },
  useDragHandlers = function useDragHandlers(
    input: DragHandlerInput,
  ): DragHandlersResult {
    const body = useBodyDragHandlers(input),
      dragSourceHandlers = useRowDragSourceHandlers(input),
      dragOverHandler = useRowDragOverHandler(input),
      dropHandlers = useRowDropHandlers(input);
    return useMemo(() => {
      const returnValue: DragHandlersResult = {
        body,
        row: {
          ...dragSourceHandlers,
          ...dragOverHandler,
          ...dropHandlers,
        },
      };
      return returnValue;
    }, [body, dragOverHandler, dragSourceHandlers, dropHandlers]);
  },
  tableRowsDragModelModule = { useDragHandlers };

export default tableRowsDragModelModule;
