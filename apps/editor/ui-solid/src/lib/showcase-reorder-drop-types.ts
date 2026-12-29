/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-reorder-drop-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type DomainTypes from "../types/domain";

type ReorderPlacement = "before" | "after" | "into";
type DragEvent = LockedShowcaseDragEvent;
type HandlerDragEvent = LockedDOMDragEvent;

interface DropHandlers {
  readonly handleDrawerDrop: (
    event: HandlerDragEvent,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDrop: (
    event: HandlerDragEvent,
    parentId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrawerSurfaceDrop: (
    event: HandlerDragEvent,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
  ) => void;
  readonly handleDrop: (
    /* jscpd:ignore-start */
    event: HandlerDragEvent,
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
/* jscpd:ignore-end */
