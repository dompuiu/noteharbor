import type { NamedRecord, NamedRecordDropTarget } from "./named-records";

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

export default interface NamedRecordsDragTypes<T extends NamedRecord> {
  readonly NamedRecordsDragController: NamedRecordsDragController;
  readonly NamedRecordsDragOptions: NamedRecordsDragOptions<T>;
}
