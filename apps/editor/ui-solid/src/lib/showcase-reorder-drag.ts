/* oxlint-disable typescript/no-unsafe-type-assertion -- The showcase-reorder-drag module keeps the ported React structure and co-located handlers. */
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

type ReorderDragEventSolid = LockedDOMDragEvent;

interface DragHandlers {
  readonly handleDragLeave: (
    eventSolid: ReorderDragEventSolid,
    nodeIdSolid: number,
  ) => void;
  readonly handleDragOver: (
    eventSolid: ReorderDragEventSolid,
    nodeIdSolid: number,
    optionsSolid?: { readonly container?: boolean },
  ) => void;
  readonly handleDragStart: (
    eventSolid: ReorderDragEventSolid,
    nodeIdSolid: number,
  ) => void;
}

interface DragOverInput {
  readonly bounds: LockedDOMRect;
  readonly container?: boolean;
  readonly event: LockedShowcaseDragEvent;
  readonly nodeId: number;
}

type DragLeaveHandler = DragHandlers["handleDragLeave"];
type DragOverHandler = DragHandlers["handleDragOver"];
type DragStartHandler = DragHandlers["handleDragStart"];

const {
    autoScroll: autoScrollSolid,
    isCenter: isCenterSolid,
    isNoopMove: isNoopMoveSolid,
    placementForEvent: placementForEventSolid,
  } = showcaseReorderGeometryModule,
  isLastNodeForDropSolid = function isLastNodeForDropSolid(
    contextSolid: ShowcaseReorderContext,
    nodeIdSolid: number,
  ): boolean {
    const nodesSolid = contextSolid.getLatestNodes();

    return (
      nodesSolid.findIndex((nodeSolid) => nodeSolid.id === nodeIdSolid) ===
      nodesSolid.length - 1
    );
  },
  isNoopDropSolid = function isNoopDropSolid(
    contextSolid: ShowcaseReorderContext,
    nodeIdSolid: number,
    placementSolid: "before" | "after",
  ): boolean {
    return isNoopMoveSolid({
      nodes: contextSolid.getLatestNodes(),
      placement: placementSolid,
      sourceId: contextSolid.draggedId,
      targetId: nodeIdSolid,
    });
  },
  handleMiddleDragOverSolid = function handleMiddleDragOverSolid(
    contextSolid: ShowcaseReorderContext,
    inputSolid: DragOverInput,
  ): void {
    inputSolid.event.preventDefault();
    Reflect.set(inputSolid.event.dataTransfer, "dropEffect", "move");

    if (
      contextSolid.drawerId !== inputSolid.nodeId &&
      contextSolid.springId !== inputSolid.nodeId
    ) {
      contextSolid.startSpring(inputSolid.nodeId);
    }
    contextSolid.setDrawerTarget(undefined);
    contextSolid.setDropTarget({
      nodeId: inputSolid.nodeId,
      placement: "into",
    });
  },
  // One indicator per gap: `after` is only active on the last card (the
  // End position). Any other `after` duplicates the next card's `before`.
  resolveEdgePlacementSolid = function resolveEdgePlacementSolid(
    contextSolid: ShowcaseReorderContext,
    inputSolid: DragOverInput,
  ): "before" | "after" | undefined {
    const placementSolid = placementForEventSolid(
      inputSolid.event,
      inputSolid.bounds,
    );

    if (
      placementSolid === "after" &&
      !isLastNodeForDropSolid(contextSolid, inputSolid.nodeId)
    ) {
      return undefined;
    }
    if (isNoopDropSolid(contextSolid, inputSolid.nodeId, placementSolid)) {
      return undefined;
    }
    return placementSolid;
  },
  updateEdgeDropTargetSolid = function updateEdgeDropTargetSolid(
    contextSolid: ShowcaseReorderContext,
    nodeIdSolid: number,
    placementSolid: "before" | "after",
  ): void {
    contextSolid.setDropTarget((currentSolid) => {
      if (
        currentSolid?.nodeId === nodeIdSolid &&
        currentSolid.placement === placementSolid
      ) {
        return currentSolid;
      }
      return { nodeId: nodeIdSolid, placement: placementSolid };
    });
  },
  applyEdgeDropTargetSolid = function applyEdgeDropTargetSolid(
    contextSolid: ShowcaseReorderContext,
    inputSolid: DragOverInput,
    placementSolid: "before" | "after" | undefined,
  ): void {
    if (!placementSolid) {
      contextSolid.clearDropTarget();
      return;
    }
    inputSolid.event.preventDefault();
    Reflect.set(inputSolid.event.dataTransfer, "dropEffect", "move");
    updateEdgeDropTargetSolid(contextSolid, inputSolid.nodeId, placementSolid);
  },
  handleDragStartActionSolid = function handleDragStartActionSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: LockedShowcaseDragEvent,
    nodeIdSolid: number,
  ): void {
    eventSolid.stopPropagation();
    Reflect.set(eventSolid.dataTransfer, "effectAllowed", "move");
    eventSolid.dataTransfer.setData("text/plain", String(nodeIdSolid));
    contextSolid.setDraggedId(nodeIdSolid);
    contextSolid.setDropTarget(undefined);
    contextSolid.setDrawerId(undefined);
    contextSolid.setDrawerTarget(undefined);
    contextSolid.clearSpring();
  },
  isMiddleDragInputSolid = function isMiddleDragInputSolid(
    contextSolid: ShowcaseReorderContext,
    inputSolid: DragOverInput,
  ): boolean {
    return (
      inputSolid.container === true &&
      inputSolid.nodeId !== contextSolid.draggedId &&
      isCenterSolid(inputSolid.event, inputSolid.bounds)
    );
  },
  // Moving off the middle cancels a pending spring, but an open drawer stays
  // Open: the pointer has to cross the card's edge and the gap above the
  // Drawer to reach its rows, and that path is not the middle. The drawer
  // Closes when another spring completes, on Escape, or when the drag ends.
  handleDragOverActionSolid = function handleDragOverActionSolid(
    contextSolid: ShowcaseReorderContext,
    inputSolid: DragOverInput,
  ): void {
    if (contextSolid.draggedId === undefined) {
      return;
    }
    autoScrollSolid(inputSolid.event);
    if (isMiddleDragInputSolid(contextSolid, inputSolid)) {
      handleMiddleDragOverSolid(contextSolid, inputSolid);
      return;
    }
    contextSolid.clearSpringForNode(inputSolid.nodeId);
    applyEdgeDropTargetSolid(
      contextSolid,
      inputSolid,
      resolveEdgePlacementSolid(contextSolid, inputSolid),
    );
  },
  isLeaveInsideCellSolid = function isLeaveInsideCellSolid(
    eventSolid: LockedShowcaseDragEvent,
  ): boolean {
    const cellSolid = eventSolid.currentTarget;

    return (
      eventSolid.relatedTarget instanceof Node &&
      cellSolid.contains(eventSolid.relatedTarget)
    );
  },
  clearDropTargetForNodeSolid = function clearDropTargetForNodeSolid(
    contextSolid: ShowcaseReorderContext,
    nodeIdSolid: number,
  ): void {
    contextSolid.setDropTarget(
      (
        currentSolid,
      ):
        | {
            readonly nodeId: number;
            readonly placement: "before" | "after" | "into";
          }
        | undefined => {
        if (currentSolid?.nodeId === nodeIdSolid) {
          return undefined;
        }
        return currentSolid;
      },
    );
  },
  // A drawer outlives this leave: the pointer crosses the gap between the
  // Card and its rows, and a leave fired there must not unmount the list the
  // Collector is aiming at. The bridge pseudo-element keeps that gap inside
  // The drawer, so a real leave only clears this cell's highlight.
  handleDragLeaveActionSolid = function handleDragLeaveActionSolid(
    contextSolid: ShowcaseReorderContext,
    eventSolid: LockedShowcaseDragEvent,
    nodeIdSolid: number,
  ): void {
    if (isLeaveInsideCellSolid(eventSolid)) {
      return;
    }
    if (contextSolid.springId === nodeIdSolid) {
      contextSolid.clearSpring();
    }
    contextSolid.setDrawerTarget(undefined);
    clearDropTargetForNodeSolid(contextSolid, nodeIdSolid);
  },
  createDragLeaveHandlerSolid = function createDragLeaveHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DragLeaveHandler {
    return (eventSolid, nodeIdSolid): void => {
      handleDragLeaveActionSolid(
        contextSolid,
        eventSolid as LockedShowcaseDragEvent,
        nodeIdSolid,
      );
    };
  },
  createDragOverHandlerSolid = function createDragOverHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DragOverHandler {
    return (
      eventSolid,
      nodeIdSolid,
      { container: containerSolid = false } = {},
    ): void => {
      const showcaseEventSolid = eventSolid as LockedShowcaseDragEvent;
      handleDragOverActionSolid(contextSolid, {
        bounds: showcaseEventSolid.currentTarget.getBoundingClientRect(),
        container: containerSolid,
        event: showcaseEventSolid,
        nodeId: nodeIdSolid,
      });
    };
  },
  createDragStartHandlerSolid = function createDragStartHandlerSolid(
    contextSolid: ShowcaseReorderContext,
  ): DragStartHandler {
    return (eventSolid, nodeIdSolid): void => {
      handleDragStartActionSolid(
        contextSolid,
        eventSolid as LockedShowcaseDragEvent,
        nodeIdSolid,
      );
    };
  },
  createDragHandlersSolid = function createDragHandlersSolid(
    contextSolid: ShowcaseReorderContext,
  ): DragHandlers {
    return {
      handleDragLeave: createDragLeaveHandlerSolid(contextSolid),
      handleDragOver: createDragOverHandlerSolid(contextSolid),
      handleDragStart: createDragStartHandlerSolid(contextSolid),
    };
  };

export default createDragHandlersSolid;
