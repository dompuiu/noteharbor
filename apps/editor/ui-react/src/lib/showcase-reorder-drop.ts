import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import type ShowcaseReorderDropTypes from "./showcase-reorder-drop-types";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";
import showcaseTreeModule from "./showcase-tree";

type ReorderPlacement = ShowcaseReorderDropTypes["ReorderPlacement"];
type ReorderDropTarget = NonNullable<ShowcaseReorderContext["dropTarget"]>;
type ReorderDrawerTarget = NonNullable<ShowcaseReorderContext["drawerTarget"]>;
type DragEvent = ShowcaseReorderDropTypes["DragEvent"];
type DropHandlers = ShowcaseReorderDropTypes["DropHandlers"];
type DropOrderRequest = ShowcaseReorderDropTypes["DropOrderRequest"];
type DropHandlerInput = ShowcaseReorderDropTypes["DropHandlerInput"];
type DrawerDropHandlerInput =
  ShowcaseReorderDropTypes["DrawerDropHandlerInput"];
type DrawerDropHandler =
  ShowcaseReorderDropTypes["DropHandlers"]["handleDrawerDrop"];
type DrawerIntoDropHandler =
  ShowcaseReorderDropTypes["DropHandlers"]["handleDrawerIntoDrop"];
type DrawerSurfaceDropHandler =
  ShowcaseReorderDropTypes["DropHandlers"]["handleDrawerSurfaceDrop"];
type DropHandler = ShowcaseReorderDropTypes["DropHandlers"]["handleDrop"];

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
    event: DragEvent,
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
    event: DragEvent,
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
  isSameNodeOrder = function isSameNodeOrder(
    current: readonly DomainTypes.ShowcaseNode[],
    next: readonly DomainTypes.ShowcaseNode[],
  ): boolean {
    return next.every((node, index) => node.id === current[index].id);
  },
  applyDropOrder = function applyDropOrder(
    context: ShowcaseReorderContext,
    current: readonly DomainTypes.ShowcaseNode[],
    request: {
      readonly from: number;
      readonly placement: "before" | "after";
      readonly targetIndex: number;
    },
  ): void {
    const next = moveNodeToIndex({
      from: request.from,
      nodes: current,
      placement: request.placement,
      targetIndex: request.targetIndex,
    });
    if (isSameNodeOrder(current, next)) {
      return;
    }
    context.onReorder?.(next.map((node) => node.id));
  },
  dropOrder = function dropOrder(
    context: ShowcaseReorderContext,
    targetId: number,
    placement: "before" | "after",
  ): void {
    const current = context.getLatestNodes(),
      from = current.findIndex((node) => node.id === context.draggedId),
      to = current.findIndex((node) => node.id === targetId);
    if (from === -1 || to === -1) {
      return;
    }
    applyDropOrder(context, current, { from, placement, targetIndex: to });
  },
  completeIntoDrop = function completeIntoDrop(
    context: ShowcaseReorderContext,
    request: DropOrderRequest,
  ): void {
    context.onMove?.(
      request.sourceId,
      request.targetId,
      appendPositionFor(request.children, request.sourceId),
    );
  },
  completeDrop = function completeDrop(
    context: ShowcaseReorderContext,
    request: DropOrderRequest,
  ): void {
    if (request.placement === "into") {
      completeIntoDrop(context, request);
      return;
    }
    if (
      isNoopMove({
        nodes: context.getLatestNodes(),
        placement: request.placement,
        sourceId: request.sourceId,
        targetId: request.targetId,
      })
    ) {
      return;
    }
    dropOrder(context, request.targetId, request.placement);
  },
  prepareDropEvent = function prepareDropEvent(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  },
  dropRequestFor = function dropRequestFor(
    context: ShowcaseReorderContext,
    event: DragEvent,
    request: DropHandlerInput,
  ): DropOrderRequest | undefined {
    const sourceId = context.draggedId;
    if (sourceId === undefined) {
      return undefined;
    }
    return {
      children: request.children ?? [],
      placement: resolveDropPlacement(
        event,
        request.targetId,
        context.dropTarget,
      ),
      sourceId,
      targetId: request.targetId,
    };
  },
  handleDropAction = function handleDropAction(
    context: ShowcaseReorderContext,
    event: DragEvent,
    request: DropHandlerInput,
  ): void {
    prepareDropEvent(event);

    const drop = dropRequestFor(context, event, request);

    context.clear();
    if (drop) {
      completeDrop(context, drop);
    }
  },
  drawerDropIndex = function drawerDropIndex(
    context: ShowcaseReorderContext,
    event: DragEvent,
    request: DrawerDropHandlerInput,
  ): number | undefined {
    const placement = resolveDrawerDropPlacement(
      event,
      request.childId,
      context.drawerTarget,
    );
    return indexForDrop({
      children: request.children,
      placement,
      sourceId: context.draggedId,
      targetId: request.childId,
    });
  },
  handleDrawerDropAction = function handleDrawerDropAction(
    context: ShowcaseReorderContext,
    event: DragEvent,
    request: DrawerDropHandlerInput,
  ): void {
    if (context.draggedId === undefined) {
      return;
    }
    stopDrawerEvent(event);
    const index = drawerDropIndex(context, event, request);

    context.clear();
    if (index === undefined || request.parentId === undefined) {
      return;
    }
    context.onMove?.(context.draggedId, request.parentId, index);
  },
  moveToContainerEnd = function moveToContainerEnd(
    context: ShowcaseReorderContext,
    parentId: number | undefined,
    request: {
      readonly children: readonly DomainTypes.ShowcaseNode[];
      readonly sourceId: number;
    },
  ): void {
    if (parentId !== undefined) {
      context.onMove?.(
        request.sourceId,
        parentId,
        appendPositionFor(request.children, request.sourceId),
      );
    }
  },
  handleDrawerSurfaceDropAction = function handleDrawerSurfaceDropAction(
    context: ShowcaseReorderContext,
    event: DragEvent,
    children: readonly DomainTypes.ShowcaseNode[],
  ): void {
    if (context.draggedId === undefined) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    const sourceId = context.draggedId,
      targetParent = context.drawerId;

    context.clear();
    moveToContainerEnd(context, targetParent, { children, sourceId });
  },
  // "Into" always appends, both on the card and on a nested grouping's row, so
  // The gesture means one thing at every depth.
  handleDrawerIntoDropAction = function handleDrawerIntoDropAction(
    context: ShowcaseReorderContext,
    event: DragEvent,
    request: {
      readonly children: readonly DomainTypes.ShowcaseNode[];
      readonly parentId: number;
    },
  ): void {
    if (context.draggedId === undefined) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    const sourceId = context.draggedId;
    context.clear();
    moveToContainerEnd(context, request.parentId, {
      children: request.children,
      sourceId,
    });
  },
  createDrawerDropHandler = function createDrawerDropHandler(
    context: ShowcaseReorderContext,
  ): DrawerDropHandler {
    return (event, childId, { children, parentId }): void => {
      handleDrawerDropAction(context, event, { childId, children, parentId });
    };
  },
  createDrawerIntoDropHandler = function createDrawerIntoDropHandler(
    context: ShowcaseReorderContext,
  ): DrawerIntoDropHandler {
    return (event, parentId, { children = [] } = {}): void => {
      handleDrawerIntoDropAction(context, event, { children, parentId });
    };
  },
  createDrawerSurfaceDropHandler = function createDrawerSurfaceDropHandler(
    context: ShowcaseReorderContext,
  ): DrawerSurfaceDropHandler {
    return (event, { children = [] } = {}): void => {
      handleDrawerSurfaceDropAction(context, event, children);
    };
  },
  createDropHandler = function createDropHandler(
    context: ShowcaseReorderContext,
  ): DropHandler {
    return (event, targetId, { children = [] } = {}): void => {
      handleDropAction(context, event, { children, targetId });
    };
  },
  createDropHandlers = function createDropHandlers(
    context: ShowcaseReorderContext,
  ): DropHandlers {
    return {
      handleDrawerDrop: createDrawerDropHandler(context),
      handleDrawerIntoDrop: createDrawerIntoDropHandler(context),
      handleDrawerSurfaceDrop: createDrawerSurfaceDropHandler(context),
      handleDrop: createDropHandler(context),
    };
  };

export default createDropHandlers;
