import type DomainTypes from "../types/domain";

interface ReorderDropTarget {
  readonly nodeId: number;
  readonly placement: "before" | "after" | "into";
}

interface ShowcaseReorderHandle {
  readonly draggedId: number | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly drawerId: number | undefined;
  readonly clear: () => void;
  readonly handleDragStart: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly handleDragLeave: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly handleDragOver: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options?: { readonly container?: boolean },
  ) => void;
  readonly handleDrop: (
    event: LockedDOMDragEvent,
    nodeId: number,
    options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface ReorderableCellRender {
  readonly grip: ReadonlyContent;
  readonly menu: ReadonlyContent;
}

interface ReorderCellHandlers {
  readonly onDragEnd: (() => void) | undefined;
  readonly onDragLeave:
    | ((event: LockedDOMDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDragOver:
    | ((event: LockedDOMDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDragStart:
    | ((event: LockedDOMDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDrop:
    | ((event: LockedDOMDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
}

export default interface ShowcaseReorderableCellTypes {
  readonly reorderCellHandlers: ReorderCellHandlers;
  readonly reorderDropTarget: ReorderDropTarget;
  readonly reorderableCellRender: ReorderableCellRender;
  readonly showcaseReorderHandle: ShowcaseReorderHandle;
}
