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

export default interface ShowcaseReorderController {
  readonly clear: () => void;
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly handleDragLeave: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly handleDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
    { container }?: { readonly container?: boolean },
  ) => void;
  readonly handleDragStart: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ) => void;
  readonly handleDrawerDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    parentId: number,
  ) => void;
  readonly handleDrawerIntoDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    parentId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrawerSurfaceDragOver: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    _options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrawerSurfaceDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    targetId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly springId: number | undefined;
}
