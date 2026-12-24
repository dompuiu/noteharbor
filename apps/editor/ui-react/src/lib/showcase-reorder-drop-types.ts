import type DomainTypes from "../types/domain";

type ReorderPlacement = "before" | "after" | "into";
type DragEvent = LockedReactDragEvent<LockedHTMLElement>;

interface DropHandlers {
  readonly handleDrawerDrop: (
    event: DragEvent,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDrop: (
    event: DragEvent,
    parentId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrawerSurfaceDrop: (
    event: DragEvent,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrop: (
    event: DragEvent,
    targetId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
}

interface DropOrderRequest {
  readonly children: readonly DomainTypes.ShowcaseNode[];
  readonly placement: ReorderPlacement;
  readonly sourceId: number;
  readonly targetId: number;
}

interface DropHandlerInput {
  readonly children?: readonly DomainTypes.ShowcaseNode[];
  readonly targetId: number;
}

interface DrawerDropHandlerInput {
  readonly childId: number;
  readonly children: readonly DomainTypes.ShowcaseNode[];
  readonly parentId: number | undefined;
}

export default interface ShowcaseReorderDropTypes {
  readonly DragEvent: DragEvent;
  readonly DrawerDropHandlerInput: DrawerDropHandlerInput;
  readonly DropHandlers: DropHandlers;
  readonly DropHandlerInput: DropHandlerInput;
  readonly DropOrderRequest: DropOrderRequest;
  readonly ReorderPlacement: ReorderPlacement;
}
