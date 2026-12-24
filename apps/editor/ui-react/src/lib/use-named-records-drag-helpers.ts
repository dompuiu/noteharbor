import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import type { NamedRecord, NamedRecordDropTarget } from "./named-records";
import reorderIdsModule, { type DropPlacement } from "./reorder-ids";
import namedRecordsDragPreviewHelpersModule from "./named-records-drag-preview-helpers";

interface NamedRecordsDragOptions<T extends NamedRecord> {
  readonly canReorder: boolean;
  readonly onError: (message: string) => void;
  readonly onReorder?: (ids: readonly number[]) => void | Promise<void>;
  readonly records: readonly T[];
  readonly releaseFocusLatch: () => void;
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
}

interface NamedRecordsDragState {
  readonly dragPreviewReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly draggedId: number | undefined;
  readonly dropTarget: NamedRecordDropTarget | undefined;
  readonly setDraggedId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDropTarget: Dispatch<
    SetStateAction<NamedRecordDropTarget | undefined>
  >;
}

type NamedRecordsDragContext<T extends NamedRecord> =
  NamedRecordsDragOptions<T> & NamedRecordsDragState;

interface NamedRecordsDragController {
  readonly beginDrag: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly clearDrag: () => void;
  readonly draggedId: number | undefined;
  readonly dropTarget: NamedRecordDropTarget | undefined;
  readonly handleBodyDragOver: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly handleBodyDrop: (
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ) => void;
  readonly handleRowDragOver: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly handleRowDrop: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly leaveRow: (
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ) => void;
}

const {
    applyNamedRecordsReorder,
    beginNamedRecordsDrag,
    clearNamedRecordsDrag,
    leaveNamedRecordsRow,
  } = namedRecordsDragPreviewHelpersModule,
  { dropPlacementAt, droppedOrder } = reorderIdsModule,
  setNamedRecordsDropTarget = function setNamedRecordsDropTarget<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    recordId: number,
    placement: DropPlacement,
  ): void {
    context.setDropTarget((current) => {
      if (current?.recordId === recordId && current.placement === placement) {
        return current;
      }
      return { placement, recordId };
    });
  },
  updateNamedRecordsDropTarget = function updateNamedRecordsDropTarget<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    const row = context.rowRefs.current.get(recordId);
    if (!row) {
      return;
    }

    setNamedRecordsDropTarget(context, recordId, dropPlacementAt(event, row));
  },
  nextNamedRecordsOrder = function nextNamedRecordsOrder<T extends NamedRecord>(
    context: Readonly<NamedRecordsDragContext<T>>,
    targetRecordId: number,
    placement: DropPlacement,
  ): readonly number[] | undefined {
    const { draggedId } = context;
    if (draggedId === undefined) {
      return undefined;
    }

    return droppedOrder(context.records, {
      draggedId,
      placement,
      targetId: targetRecordId,
    });
  },
  applyNextNamedRecordsOrder = async function applyNextNamedRecordsOrder<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    nextOrder: readonly number[],
  ): Promise<void> {
    if (!context.onReorder) {
      return;
    }
    await applyNamedRecordsReorder(
      context.onReorder,
      nextOrder,
      context.onError,
    );
  },
  reorderNamedRecordsAt = async function reorderNamedRecordsAt<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    targetRecordId: number,
    placement: DropPlacement,
  ): Promise<void> {
    if (!context.canReorder || !context.onReorder) {
      clearNamedRecordsDrag(context);
      return;
    }

    const nextOrder = nextNamedRecordsOrder(context, targetRecordId, placement);
    clearNamedRecordsDrag(context);
    if (!nextOrder) {
      return;
    }

    await applyNextNamedRecordsOrder(context, nextOrder);
  },
  isValidNamedRecordsDrop = function isValidNamedRecordsDrop<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
    dropTarget: NamedRecordDropTarget | undefined,
  ): dropTarget is NamedRecordDropTarget {
    return (
      !event.defaultPrevented &&
      context.canReorder &&
      context.draggedId !== undefined &&
      dropTarget !== undefined
    );
  },
  handleNamedRecordsBodyDrop = function handleNamedRecordsBodyDrop<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ): void {
    const { dropTarget } = context;
    if (!isValidNamedRecordsDrop(context, event, dropTarget)) {
      return;
    }

    event.preventDefault();
    void reorderNamedRecordsAt(
      context,
      dropTarget.recordId,
      dropTarget.placement,
    );
  },
  handleNamedRecordsBodyDragOver = function handleNamedRecordsBodyDragOver<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ): void {
    if (!context.canReorder || context.draggedId === undefined) {
      return;
    }

    event.preventDefault();
  },
  handleNamedRecordsRowDragOver = function handleNamedRecordsRowDragOver<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    if (!context.canReorder || context.draggedId === undefined) {
      return;
    }

    event.preventDefault();
    updateNamedRecordsDropTarget(context, recordId, event);
  },
  handleNamedRecordsRowDrop = function handleNamedRecordsRowDrop<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    event.preventDefault();
    let value = dropPlacementAt(event, event.currentTarget);
    if (context.dropTarget?.recordId === recordId) {
      value = context.dropTarget.placement;
    }
    void reorderNamedRecordsAt(context, recordId, value);
  },
  useNamedRecordsDragState =
    function useNamedRecordsDragState(): NamedRecordsDragState {
      const [draggedId, setDraggedId] = useState<number | undefined>(),
        [dropTarget, setDropTarget] = useState<
          NamedRecordDropTarget | undefined
        >(),
        dragPreviewReference = useRef<HTMLElement | undefined>(undefined);
      return {
        dragPreviewReference,
        draggedId,
        dropTarget,
        setDraggedId,
        setDropTarget,
      };
    },
  useNamedRecordsDragCoreHandlers = function useNamedRecordsDragCoreHandlers<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
  ): Pick<
    NamedRecordsDragController,
    "beginDrag" | "clearDrag" | "draggedId" | "dropTarget"
  > {
    return {
      beginDrag: (recordId, event): void => {
        beginNamedRecordsDrag(recordId, event, context);
      },
      clearDrag: (): void => {
        clearNamedRecordsDrag(context);
      },
      draggedId: context.draggedId,
      dropTarget: context.dropTarget,
    };
  },
  useNamedRecordsDragBodyHandlers = function useNamedRecordsDragBodyHandlers<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
  ): Pick<NamedRecordsDragController, "handleBodyDragOver" | "handleBodyDrop"> {
    return {
      handleBodyDragOver: (event): void => {
        handleNamedRecordsBodyDragOver(context, event);
      },
      handleBodyDrop: (event): void => {
        handleNamedRecordsBodyDrop(context, event);
      },
    };
  },
  useNamedRecordsDragRowHandlers = function useNamedRecordsDragRowHandlers<
    T extends NamedRecord,
  >(
    context: Readonly<NamedRecordsDragContext<T>>,
  ): Pick<
    NamedRecordsDragController,
    "handleRowDragOver" | "handleRowDrop" | "leaveRow"
  > {
    return {
      handleRowDragOver: (recordId, event): void => {
        handleNamedRecordsRowDragOver(context, recordId, event);
      },
      handleRowDrop: (recordId, event): void => {
        handleNamedRecordsRowDrop(context, recordId, event);
      },
      leaveRow: (recordId, event): void => {
        leaveNamedRecordsRow(context, recordId, event);
      },
    };
  },
  useNamedRecordsDragController = function useNamedRecordsDragController<
    T extends NamedRecord,
  >(options: Readonly<NamedRecordsDragOptions<T>>): NamedRecordsDragController {
    const state = useNamedRecordsDragState(),
      context = { ...options, ...state },
      coreHandlers = useNamedRecordsDragCoreHandlers(context),
      bodyHandlers = useNamedRecordsDragBodyHandlers(context),
      rowHandlers = useNamedRecordsDragRowHandlers(context);
    return { ...coreHandlers, ...bodyHandlers, ...rowHandlers };
  },
  namedRecordsDragHelpersModule = {
    useNamedRecordsDragController,
  };

export default namedRecordsDragHelpersModule;
