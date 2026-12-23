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
  readonly handleDragStart: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly handleDragLeave: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly handleDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options?: { readonly container?: boolean },
  ) => void;
  readonly handleDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface ReorderableCellRender {
  readonly grip: LockedReactNode;
  readonly menu: LockedReactNode;
}

interface ReorderCellHandlers {
  readonly onDragEnd: (() => void) | undefined;
  readonly onDragLeave:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDragOver:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDragStart:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
  readonly onDrop:
    | ((event: LockedReactDragEvent<LockedHTMLDivElement>) => void)
    | undefined;
}

export default interface ShowcaseReorderableCellTypes {
  readonly reorderCellHandlers: ReorderCellHandlers;
  readonly reorderDropTarget: ReorderDropTarget;
  readonly reorderableCellRender: ReorderableCellRender;
  readonly showcaseReorderHandle: ShowcaseReorderHandle;
}
