import type DomainTypes from "../types/domain";

type ReorderPlacement = "before" | "after" | "into";

interface ReorderDropTarget {
  readonly nodeId: number;
  readonly placement: ReorderPlacement;
}

interface ReorderDrawerTarget {
  readonly childId: number | undefined;
  readonly parentId: number | undefined;
  readonly placement: ReorderPlacement;
}

interface ReorderActions {
  readonly clear: () => void;
  readonly handleDragLeave: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly handleDragOver: (
    event: LockedDOMDragEvent,
    nodeId: number,
    { container }?: { readonly container?: boolean },
  ) => void;
  readonly handleDragStart: (event: LockedDOMDragEvent, nodeId: number) => void;
  readonly handleDrawerDragOver: (
    event: LockedDOMDragEvent,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerDrop: (
    event: LockedDOMDragEvent,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDragOver: (
    event: LockedDOMDragEvent,
    parentId: number,
  ) => void;
  readonly handleDrawerIntoDrop: (
    event: LockedDOMDragEvent,
    parentId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrawerSurfaceDragOver: (
    event: LockedDOMDragEvent,
    _options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrawerSurfaceDrop: (
    event: LockedDOMDragEvent,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrop: (
    event: LockedDOMDragEvent,
    targetId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

export default interface ShowcaseReorderController extends ReorderActions {
  readonly actions: ReorderActions;
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly springId: number | undefined;
}
