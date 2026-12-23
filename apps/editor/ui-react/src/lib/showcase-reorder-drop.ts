import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";
import showcaseTreeModule from "./showcase-tree";

type ReorderPlacement = "before" | "after" | "into";
type ReorderDropTarget = NonNullable<ShowcaseReorderContext["dropTarget"]>;
type ReorderDrawerTarget = NonNullable<ShowcaseReorderContext["drawerTarget"]>;

interface DropHandlers {
  readonly handleDrawerDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    childId: number,
    options: {
      readonly parentId: number | undefined;
      readonly children: readonly DomainTypes.ShowcaseNode[];
    },
  ) => void;
  readonly handleDrawerIntoDrop: (
    event: LockedReactDragEvent<LockedHTMLElement>,
    parentId: number,
    { children }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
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
}

const { appendPositionFor } = showcaseTreeModule,
  {
    drawerRowPlacement,
    indexForDrop,
    isNoopMove,
    moveNodeToIndex,
    placementForEvent,
    stopDrawerEvent,
  } = showcaseReorderGeometryModule,
  resolveDropPlacement = function resolveDropPlacement(
    event: LockedReactDragEvent<LockedHTMLElement>,
    targetId: number,
    target: ReorderDropTarget | undefined,
  ): ReorderPlacement {
    if (target?.nodeId === targetId) {
      return target.placement;
    }
    return placementForEvent(
      event,
      event.currentTarget.getBoundingClientRect(),
    );
  },
  resolveDrawerDropPlacement = function resolveDrawerDropPlacement(
    event: LockedReactDragEvent<LockedHTMLElement>,
    childId: number,
    target: ReorderDrawerTarget | undefined,
  ): ReorderPlacement {
    if (target?.childId === childId) {
      return target.placement;
    }
    return drawerRowPlacement(
      event,
      event.currentTarget.getBoundingClientRect(),
    );
  },
  createDropHandlers = function createDropHandlers(
    context: ShowcaseReorderContext,
  ): DropHandlers {
    const {
        clear,
        draggedId,
        drawerId,
        drawerTarget,
        dropTarget,
        getLatestNodes,
        onMove,
        onReorder,
      } = context,
      dropOrder = function dropOrder(
        targetId: number,
        placement: "before" | "after",
      ): void {
        const current = getLatestNodes(),
          from = current.findIndex((node) => node.id === draggedId),
          to = current.findIndex((node) => node.id === targetId);

        if (from === -1 || to === -1) {
          return;
        }

        {
          const next = moveNodeToIndex({
            from,
            nodes: current,
            placement,
            targetIndex: to,
          });

          if (next.every((node, index) => node.id === current[index].id)) {
            return;
          }

          onReorder?.(next.map((node) => node.id));
        }
      },
      completeDrop = function completeDrop({
        children,
        placement,
        sourceId,
        targetId,
      }: {
        readonly children: readonly DomainTypes.ShowcaseNode[];
        readonly placement: ReorderPlacement;
        readonly sourceId: number;
        readonly targetId: number;
      }): void {
        if (placement === "into") {
          // A container's middle appends at the end; the drawer rows place
          // Precisely, and the card can be opened afterwards to fine-tune.
          onMove?.(sourceId, targetId, appendPositionFor(children, sourceId));
          return;
        }

        if (
          isNoopMove({
            nodes: getLatestNodes(),
            placement,
            sourceId,
            targetId,
          })
        ) {
          return;
        }

        dropOrder(targetId, placement);
      },
      handleDrop = function handleDrop(
        event: LockedReactDragEvent<LockedHTMLElement>,
        targetId: number,
        {
          children = [],
        }: { readonly children?: readonly DomainTypes.ShowcaseNode[] } = {},
      ): void {
        event.preventDefault();
        event.stopPropagation();
        const sourceId = draggedId,
          placement = resolveDropPlacement(event, targetId, dropTarget);

        clear();

        if (sourceId === undefined) {
          return;
        }

        completeDrop({ children, placement, sourceId, targetId });
      },
      handleDrawerDrop = function handleDrawerDrop(
        event: LockedReactDragEvent<LockedHTMLElement>,
        childId: number,
        {
          parentId: targetParent,
          children,
        }: {
          readonly parentId: number | undefined;
          readonly children: readonly DomainTypes.ShowcaseNode[];
        },
      ): void {
        if (draggedId === undefined) {
          return;
        }

        stopDrawerEvent(event);
        const placement = resolveDrawerDropPlacement(
            event,
            childId,
            drawerTarget,
          ),
          index = indexForDrop({
            children,
            placement,
            sourceId: draggedId,
            targetId: childId,
          });

        clear();

        if (index === undefined || targetParent === undefined) {
          return;
        }

        onMove?.(draggedId, targetParent, index);
      },
      handleDrawerSurfaceDrop = function handleDrawerSurfaceDrop(
        event: LockedReactDragEvent<LockedHTMLElement>,
        {
          children = [],
        }: { readonly children?: readonly DomainTypes.ShowcaseNode[] } = {},
      ): void {
        if (draggedId === undefined) {
          return;
        }

        event.stopPropagation();
        event.preventDefault();
        const sourceId = draggedId,
          targetParent = drawerId;

        clear();

        if (targetParent !== undefined) {
          onMove?.(
            sourceId,
            targetParent,
            appendPositionFor(children, sourceId),
          );
        }
      },
      handleDrawerIntoDrop = function handleDrawerIntoDrop(
        event: LockedReactDragEvent<LockedHTMLElement>,
        parentId: number,
        {
          children = [],
        }: { readonly children?: readonly DomainTypes.ShowcaseNode[] } = {},
      ): void {
        if (draggedId === undefined) {
          return;
        }

        event.stopPropagation();
        event.preventDefault();
        const sourceId = draggedId;

        clear();
        // "Into" always appends, both on the card and on a nested grouping's row,
        // So the gesture means one thing at every depth.
        onMove?.(sourceId, parentId, appendPositionFor(children, sourceId));
      };

    return {
      handleDrawerDrop,
      handleDrawerIntoDrop,
      handleDrawerSurfaceDrop,
      handleDrop,
    };
  };

export default createDropHandlers;
