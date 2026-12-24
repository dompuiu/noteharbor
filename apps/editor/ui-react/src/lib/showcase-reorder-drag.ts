import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

interface DragHandlers {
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
}

interface DragOverInput {
  readonly bounds: LockedDOMRect;
  readonly container?: boolean;
  readonly event: LockedReactDragEvent<LockedHTMLElement>;
  readonly nodeId: number;
}

type DragLeaveHandler = DragHandlers["handleDragLeave"];
type DragOverHandler = DragHandlers["handleDragOver"];
type DragStartHandler = DragHandlers["handleDragStart"];

const { autoScroll, isCenter, isNoopMove, placementForEvent } =
    showcaseReorderGeometryModule,
  isLastNodeForDrop = function isLastNodeForDrop(
    context: ShowcaseReorderContext,
    nodeId: number,
  ): boolean {
    const nodes = context.getLatestNodes();

    return nodes.findIndex((node) => node.id === nodeId) === nodes.length - 1;
  },
  isNoopDrop = function isNoopDrop(
    context: ShowcaseReorderContext,
    nodeId: number,
    placement: "before" | "after",
  ): boolean {
    return isNoopMove({
      nodes: context.getLatestNodes(),
      placement,
      sourceId: context.draggedId,
      targetId: nodeId,
    });
  },
  handleMiddleDragOver = function handleMiddleDragOver(
    context: ShowcaseReorderContext,
    input: DragOverInput,
  ): void {
    input.event.preventDefault();
    Reflect.set(input.event.dataTransfer, "dropEffect", "move");

    if (
      context.drawerId !== input.nodeId &&
      context.springId !== input.nodeId
    ) {
      context.startSpring(input.nodeId);
    }
    context.setDrawerTarget(undefined);
    context.setDropTarget({ nodeId: input.nodeId, placement: "into" });
  },
  // One indicator per gap: `after` is only active on the last card (the
  // End position). Any other `after` duplicates the next card's `before`.
  resolveEdgePlacement = function resolveEdgePlacement(
    context: ShowcaseReorderContext,
    input: DragOverInput,
  ): "before" | "after" | undefined {
    const placement = placementForEvent(input.event, input.bounds);

    if (placement === "after" && !isLastNodeForDrop(context, input.nodeId)) {
      return undefined;
    }
    if (isNoopDrop(context, input.nodeId, placement)) {
      return undefined;
    }
    return placement;
  },
  updateEdgeDropTarget = function updateEdgeDropTarget(
    context: ShowcaseReorderContext,
    nodeId: number,
    placement: "before" | "after",
  ): void {
    context.setDropTarget((current) => {
      if (current?.nodeId === nodeId && current.placement === placement) {
        return current;
      }
      return { nodeId, placement };
    });
  },
  applyEdgeDropTarget = function applyEdgeDropTarget(
    context: ShowcaseReorderContext,
    input: DragOverInput,
    placement: "before" | "after" | undefined,
  ): void {
    if (!placement) {
      context.clearDropTarget();
      return;
    }
    input.event.preventDefault();
    Reflect.set(input.event.dataTransfer, "dropEffect", "move");
    updateEdgeDropTarget(context, input.nodeId, placement);
  },
  handleDragStartAction = function handleDragStartAction(
    context: ShowcaseReorderContext,
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ): void {
    event.stopPropagation();
    Reflect.set(event.dataTransfer, "effectAllowed", "move");
    event.dataTransfer.setData("text/plain", String(nodeId));
    context.setDraggedId(nodeId);
    context.setDropTarget(undefined);
    context.setDrawerId(undefined);
    context.setDrawerTarget(undefined);
    context.clearSpring();
  },
  isMiddleDragInput = function isMiddleDragInput(
    context: ShowcaseReorderContext,
    input: DragOverInput,
  ): boolean {
    return (
      input.container === true &&
      input.nodeId !== context.draggedId &&
      isCenter(input.event, input.bounds)
    );
  },
  // Moving off the middle cancels a pending spring, but an open drawer stays
  // Open: the pointer has to cross the card's edge and the gap above the
  // Drawer to reach its rows, and that path is not the middle. The drawer
  // Closes when another spring completes, on Escape, or when the drag ends.
  handleDragOverAction = function handleDragOverAction(
    context: ShowcaseReorderContext,
    input: DragOverInput,
  ): void {
    if (context.draggedId === undefined) {
      return;
    }
    autoScroll(input.event);
    if (isMiddleDragInput(context, input)) {
      handleMiddleDragOver(context, input);
      return;
    }
    context.clearSpringForNode(input.nodeId);
    applyEdgeDropTarget(context, input, resolveEdgePlacement(context, input));
  },
  isLeaveInsideCell = function isLeaveInsideCell(
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): boolean {
    const cell = event.currentTarget;

    return (
      event.relatedTarget instanceof Node && cell.contains(event.relatedTarget)
    );
  },
  clearDropTargetForNode = function clearDropTargetForNode(
    context: ShowcaseReorderContext,
    nodeId: number,
  ): void {
    context.setDropTarget(
      (
        current,
      ):
        | {
            readonly nodeId: number;
            readonly placement: "before" | "after" | "into";
          }
        | undefined => {
        if (current?.nodeId === nodeId) {
          return undefined;
        }
        return current;
      },
    );
  },
  // A drawer outlives this leave: the pointer crosses the gap between the
  // Card and its rows, and a leave fired there must not unmount the list the
  // Collector is aiming at. The bridge pseudo-element keeps that gap inside
  // The drawer, so a real leave only clears this cell's highlight.
  handleDragLeaveAction = function handleDragLeaveAction(
    context: ShowcaseReorderContext,
    event: LockedReactDragEvent<LockedHTMLElement>,
    nodeId: number,
  ): void {
    if (isLeaveInsideCell(event)) {
      return;
    }
    if (context.springId === nodeId) {
      context.clearSpring();
    }
    context.setDrawerTarget(undefined);
    clearDropTargetForNode(context, nodeId);
  },
  createDragLeaveHandler = function createDragLeaveHandler(
    context: ShowcaseReorderContext,
  ): DragLeaveHandler {
    return (event, nodeId): void => {
      handleDragLeaveAction(context, event, nodeId);
    };
  },
  createDragOverHandler = function createDragOverHandler(
    context: ShowcaseReorderContext,
  ): DragOverHandler {
    return (event, nodeId, { container = false } = {}): void => {
      handleDragOverAction(context, {
        bounds: event.currentTarget.getBoundingClientRect(),
        container,
        event,
        nodeId,
      });
    };
  },
  createDragStartHandler = function createDragStartHandler(
    context: ShowcaseReorderContext,
  ): DragStartHandler {
    return (event, nodeId): void => {
      handleDragStartAction(context, event, nodeId);
    };
  },
  createDragHandlers = function createDragHandlers(
    context: ShowcaseReorderContext,
  ): DragHandlers {
    return {
      handleDragLeave: createDragLeaveHandler(context),
      handleDragOver: createDragOverHandler(context),
      handleDragStart: createDragStartHandler(context),
    };
  };

export default createDragHandlers;
