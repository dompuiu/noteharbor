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

const { autoScroll, isCenter, isNoopMove, placementForEvent } =
    showcaseReorderGeometryModule,
  createDragHandlers = function createDragHandlers(
    context: ShowcaseReorderContext,
  ): DragHandlers {
    const {
        clearDropTarget,
        clearSpring,
        clearSpringForNode,
        draggedId,
        drawerId,
        getLatestNodes,
        setDraggedId,
        setDrawerId,
        setDrawerTarget,
        setDropTarget,
        springId,
        startSpring,
      } = context,
      handleMiddleDragOver = function handleMiddleDragOver(
        event: LockedReactDragEvent<LockedHTMLElement>,
        nodeId: number,
      ): void {
        event.preventDefault();
        Reflect.set(event.dataTransfer, "dropEffect", "move");

        if (drawerId !== nodeId && springId !== nodeId) {
          startSpring(nodeId);
        }

        setDrawerTarget(undefined);
        setDropTarget({ nodeId, placement: "into" });
      },
      resolveEdgePlacement = function resolveEdgePlacement(
        event: LockedReactDragEvent<LockedHTMLElement>,
        nodeId: number,
        bounds: LockedDOMRect,
      ): "before" | "after" | undefined {
        const placement = placementForEvent(event, bounds),
          // One indicator per gap: `after` is only active on the last card (the
          // End position). Any other `after` duplicates the next card's `before`.
          targetIndex = getLatestNodes().findIndex(
            (node) => node.id === nodeId,
          );

        if (
          placement === "after" &&
          targetIndex !== getLatestNodes().length - 1
        ) {
          return undefined;
        }

        if (
          isNoopMove({
            nodes: getLatestNodes(),
            placement,
            sourceId: draggedId,
            targetId: nodeId,
          })
        ) {
          return undefined;
        }
        return placement;
      },
      applyEdgeDropTarget = function applyEdgeDropTarget(
        event: LockedReactDragEvent<LockedHTMLElement>,
        nodeId: number,
        placement: "before" | "after" | undefined,
      ): void {
        if (!placement) {
          clearDropTarget();
          return;
        }

        event.preventDefault();
        Reflect.set(event.dataTransfer, "dropEffect", "move");
        setDropTarget((current) => {
          if (current?.nodeId === nodeId && current.placement === placement) {
            return current;
          }
          return { nodeId, placement };
        });
      },
      handleDragStart = function handleDragStart(
        event: LockedReactDragEvent<LockedHTMLElement>,
        nodeId: number,
      ): void {
        event.stopPropagation();
        Reflect.set(event.dataTransfer, "effectAllowed", "move");
        event.dataTransfer.setData("text/plain", String(nodeId));
        setDraggedId(nodeId);
        setDropTarget(undefined);
        setDrawerId(undefined);
        setDrawerTarget(undefined);
        clearSpring();
      },
      handleDragOver = function handleDragOver(
        event: LockedReactDragEvent<LockedHTMLElement>,
        nodeId: number,
        { container = false }: { readonly container?: boolean } = {},
      ): void {
        if (draggedId === undefined) {
          return;
        }

        autoScroll(event);
        const bounds = event.currentTarget.getBoundingClientRect(),
          middle = container && nodeId !== draggedId && isCenter(event, bounds);

        if (middle) {
          handleMiddleDragOver(event, nodeId);
          return;
        }

        // Moving off the middle cancels a pending spring, but an open drawer stays
        // Open: the pointer has to cross the card's edge and the gap above the
        // Drawer to reach its rows, and that path is not the middle. The drawer
        // Closes when another spring completes, on Escape, or when the drag ends.
        clearSpringForNode(nodeId);
        applyEdgeDropTarget(
          event,
          nodeId,
          resolveEdgePlacement(event, nodeId, bounds),
        );
      },
      handleDragLeave = function handleDragLeave(
        event: LockedReactDragEvent<LockedHTMLElement>,
        nodeId: number,
      ): void {
        const cell = event.currentTarget;

        // Moving from the card into its drawer (or back) stays inside the cell.
        if (
          event.relatedTarget instanceof Node &&
          cell.contains(event.relatedTarget)
        ) {
          return;
        }

        if (springId === nodeId) {
          clearSpring();
        }

        // A drawer outlives this leave: the pointer crosses the gap between the
        // Card and its rows, and a leave fired there must not unmount the list the
        // Collector is aiming at. The bridge pseudo-element keeps that gap inside
        // The drawer, so a real leave only clears this cell's highlight.
        setDrawerTarget(undefined);
        setDropTarget(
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
      };

    return { handleDragLeave, handleDragOver, handleDragStart };
  };

export default createDragHandlers;
