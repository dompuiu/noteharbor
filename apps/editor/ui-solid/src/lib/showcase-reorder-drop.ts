/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/one-var, typescript/no-unsafe-type-assertion, unicorn-js/no-adjacent-block-comments -- The showcase-reorder-drop module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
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

const { appendPositionFor: appendPositionForSolid } = showcaseTreeModule,
  /* jscpd:ignore-end */
  {
    drawerRowPlacement: drawerRowPlacementSolid,
    indexForDrop: indexForDropSolid,
    isNoopMove: isNoopMoveSolid,
    moveNodeToIndex: moveNodeToIndexSolid,
    placementForEvent: placementForEventSolid,
    stopDrawerEvent: stopDrawerEventSolid,
  } = showcaseReorderGeometryModule,
  resolveDropPlacementSolid = function resolveDropPlacementSolid(
    eventSolid: DragEvent,
    targetIdSolid: number,
    targetSolid: ReorderDropTarget | undefined,
  ): ReorderPlacement {
    if (targetSolid?.nodeId === targetIdSolid) {
      return targetSolid.placement;
    }
    return placementForEventSolid(
      eventSolid,
      eventSolid.currentTarget.getBoundingClientRect(),
    );
  },
  resolveDrawerDropPlacementSolid = function resolveDrawerDropPlacementSolid(
    eventSolid: DragEvent,
    childIdSolid: number,
    targetSolid: ReorderDrawerTarget | undefined,
  ): ReorderPlacement {
    if (targetSolid?.childId === childIdSolid) {
      return targetSolid.placement;
    }
    return drawerRowPlacementSolid(
      eventSolid,
      eventSolid.currentTarget.getBoundingClientRect(),
    );
  },
  isSameNodeOrderSolid = function isSameNodeOrderSolid(
    currentSolid: readonly DomainTypes.ShowcaseNode[],
    nextSolid: readonly DomainTypes.ShowcaseNode[],
  ): boolean {
    return nextSolid.every(
      (nodeSolid, indexSolid) => nodeSolid.id === currentSolid[indexSolid].id,
    );
  },
  applyDropOrderSolid = function applyDropOrderSolid(
    contextSolid: ShowcaseReorderContext,
    currentSolid: readonly DomainTypes.ShowcaseNode[],
    requestSolid: {
      readonly from: number;
      readonly placement: "before" | "after";
      readonly targetIndex: number;
    },
  ): void {
    const nextSolid = moveNodeToIndexSolid({
      from: requestSolid.from,
      nodes: currentSolid,
      placement: requestSolid.placement,
      targetIndex: requestSolid.targetIndex,
    });
    if (isSameNodeOrderSolid(currentSolid, nextSolid)) {
      return;
    }
    contextSolid.onReorder?.(nextSolid.map((nodeSolid) => nodeSolid.id));
  },
  dropOrderSolid = function dropOrderSolid(
    contextSolid: ShowcaseReorderContext,
    targetIdSolid: number,
    placementSolid: "before" | "after",
    sourceIdSolid: number | undefined,
  ): void {
    const currentSolid = contextSolid.getLatestNodes(),
      fromSolid = currentSolid.findIndex(
        (nodeSolid) => nodeSolid.id === sourceIdSolid,
      ),
      toSolid = currentSolid.findIndex(
        (nodeSolid) => nodeSolid.id === targetIdSolid,
      );
    if (fromSolid === -1 || toSolid === -1) {
      return;
    }
    applyDropOrderSolid(contextSolid, currentSolid, {
      from: fromSolid,
      placement: placementSolid,
      targetIndex: toSolid,
    });
  },
  completeIntoDropSolid = function completeIntoDropSolid(
    contextSolid: ShowcaseReorderContext,
    requestSolid: DropOrderRequest,
  ): void {
    contextSolid.onMove?.(
      requestSolid.sourceId,
      requestSolid.targetId,
      appendPositionForSolid(requestSolid.children, requestSolid.sourceId),
    );
  },
  completeDropSolid = function completeDropSolid(
    contextSolid: ShowcaseReorderContext,
    requestSolid: DropOrderRequest,
  ): void {
    if (requestSolid.placement === "into") {
      completeIntoDropSolid(contextSolid, requestSolid);
      return;
    }
    if (
      isNoopMoveSolid({
        nodes: contextSolid.getLatestNodes(),
        placement: requestSolid.placement,
        sourceId: requestSolid.sourceId,
        targetId: requestSolid.targetId,
      })
    ) {
      return;
    }
    dropOrderSolid(
      contextSolid,
      requestSolid.targetId,
      requestSolid.placement,
      requestSolid.sourceId,
    );
  },
  prepareDropEventSolid = function prepareDropEventSolid(
    eventSolid: DragEvent,
  ): void {
    eventSolid.preventDefault();
    eventSolid.stopPropagation();
  },
  dropRequestForSolid = function dropRequestForSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: DragEvent,
    requestSolid: DropHandlerInput,
  ): DropOrderRequest | undefined {
    const sourceIdSolid = contextSolid.draggedId;
    if (sourceIdSolid === undefined) {
      return undefined;
    }
    return {
      children: requestSolid.children ?? [],
      placement: resolveDropPlacementSolid(
        eventSolid,
        requestSolid.targetId,
        contextSolid.dropTarget,
      ),
      sourceId: sourceIdSolid,
      targetId: requestSolid.targetId,
    };
  },
  handleDropActionSolid = function handleDropActionSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: DragEvent,
    requestSolid: DropHandlerInput,
  ): void {
    prepareDropEventSolid(eventSolid);

    const dropSolid = dropRequestForSolid(
      contextSolid,
      eventSolid,
      requestSolid,
    );

    contextSolid.clear();
    if (dropSolid) {
      completeDropSolid(contextSolid, dropSolid);
    }
  },
  drawerDropIndexSolid = function drawerDropIndexSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: DragEvent,
    requestSolid: DrawerDropHandlerInput,
  ): number | undefined {
    const placementSolid = resolveDrawerDropPlacementSolid(
      eventSolid,
      requestSolid.childId,
      contextSolid.drawerTarget,
    );
    return indexForDropSolid({
      children: requestSolid.children,
      placement: placementSolid,
      sourceId: contextSolid.draggedId,
      targetId: requestSolid.childId,
    });
  },
  handleDrawerDropActionSolid = function handleDrawerDropActionSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: DragEvent,
    requestSolid: DrawerDropHandlerInput,
  ): void {
    const sourceIdSolid = contextSolid.draggedId;
    if (sourceIdSolid === undefined) {
      return;
    }
    stopDrawerEventSolid(eventSolid);
    const indexSolid = drawerDropIndexSolid(
      contextSolid,
      eventSolid,
      requestSolid,
    );

    contextSolid.clear();
    if (indexSolid === undefined || requestSolid.parentId === undefined) {
      return;
    }
    contextSolid.onMove?.(sourceIdSolid, requestSolid.parentId, indexSolid);
  },
  moveToContainerEndSolid = function moveToContainerEndSolid(
    contextSolid: ShowcaseReorderContext,
    parentIdSolid: number | undefined,
    requestSolid: {
      readonly children: readonly DomainTypes.ShowcaseNode[];
      readonly sourceId: number;
    },
  ): void {
    if (parentIdSolid !== undefined) {
      contextSolid.onMove?.(
        requestSolid.sourceId,
        parentIdSolid,
        appendPositionForSolid(requestSolid.children, requestSolid.sourceId),
      );
    }
  },
  handleDrawerSurfaceDropActionSolid =
    function handleDrawerSurfaceDropActionSolid(
      contextSolid: ShowcaseReorderContext,
      eventSolid: DragEvent,
      childrenSolid: readonly DomainTypes.ShowcaseNode[],
    ): void {
      if (contextSolid.draggedId === undefined) {
        return;
      }
      eventSolid.stopPropagation();
      eventSolid.preventDefault();
      const sourceIdSolid = contextSolid.draggedId,
        targetParentSolid = contextSolid.drawerId;

      contextSolid.clear();
      moveToContainerEndSolid(contextSolid, targetParentSolid, {
        children: childrenSolid,
        sourceId: sourceIdSolid,
      });
    },
  // "Into" always appends, both on the card and on a nested grouping's row, so
  // The gesture means one thing at every depth.
  handleDrawerIntoDropActionSolid = function handleDrawerIntoDropActionSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: DragEvent,
    requestSolid: {
      readonly children: readonly DomainTypes.ShowcaseNode[];
      readonly parentId: number;
    },
  ): void {
    if (contextSolid.draggedId === undefined) {
      return;
    }
    eventSolid.stopPropagation();
    eventSolid.preventDefault();
    const sourceIdSolid = contextSolid.draggedId;
    contextSolid.clear();
    moveToContainerEndSolid(contextSolid, requestSolid.parentId, {
      children: requestSolid.children,
      sourceId: sourceIdSolid,
    });
  },
  createDrawerDropHandlerSolid = function createDrawerDropHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DrawerDropHandler {
    return (
      eventSolid,
      childIdSolid,
      { children: childrenSolid, parentId: parentIdSolid },
    ): void => {
      handleDrawerDropActionSolid(contextSolid, eventSolid as DragEvent, {
        childId: childIdSolid,
        children: childrenSolid,
        parentId: parentIdSolid,
      });
    };
  },
  createDrawerIntoDropHandlerSolid = function createDrawerIntoDropHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DrawerIntoDropHandler {
    return (
      eventSolid,
      parentIdSolid,
      { children: childrenSolid = [] } = {},
    ): void => {
      handleDrawerIntoDropActionSolid(contextSolid, eventSolid as DragEvent, {
        children: childrenSolid,
        parentId: parentIdSolid,
      });
    };
  },
  createDrawerSurfaceDropHandlerSolid =
    function createDrawerSurfaceDropHandlerSolid(
      contextSolid: ShowcaseReorderContext,
    ): DrawerSurfaceDropHandler {
      return (eventSolid, { children: childrenSolid = [] } = {}): void => {
        handleDrawerSurfaceDropActionSolid(
          contextSolid,
          eventSolid as DragEvent,
          childrenSolid,
        );
      };
    },
  createDropHandlerSolid = function createDropHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DropHandler {
    return (
      eventSolid,
      targetIdSolid,
      { children: childrenSolid = [] } = {},
    ): void => {
      handleDropActionSolid(contextSolid, eventSolid as DragEvent, {
        children: childrenSolid,
        targetId: targetIdSolid,
      });
    };
  },
  createDropHandlersSolid = function createDropHandlersSolid(
    contextSolid: ShowcaseReorderContext,
  ): DropHandlers {
    return {
      handleDrawerDrop: createDrawerDropHandlerSolid(contextSolid),
      handleDrawerIntoDrop: createDrawerIntoDropHandlerSolid(contextSolid),
      handleDrawerSurfaceDrop:
        createDrawerSurfaceDropHandlerSolid(contextSolid),
      handleDrop: createDropHandlerSolid(contextSolid),
    };
  };

export default createDropHandlersSolid;
