import { type DragEvent, useEffect, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "./showcase-tree";

interface DropTargetOptions {
  placement: string;
  sourceId: number | undefined;
  targetId: number;
}

interface ReorderMoveOptions extends DropTargetOptions {
  nodes: DomainTypes.ShowcaseNode[];
}

interface DrawerDropOptions extends DropTargetOptions {
  children: DomainTypes.ShowcaseNode[];
}

// A grid cell has no single before/after edge, so compare the pointer to the
// Cell centre horizontally: the edges reorder, and the middle of a container
// Opens it for nesting. The order indicator stays a vertical line in the
// Column gap, never above or below a card.
const { appendPositionFor } = showcaseTreeModule,
  EDGE_RATIO = 0.24,
  SPRING_DELAY_MS = 450,
  AUTO_SCROLL_STEP = 18,
  isCenter = function isCenter(
    event: DragEvent<HTMLElement>,
    bounds: DOMRect,
  ): boolean {
    if (bounds.width <= 0) {
      return false;
    }

    const ratio = (event.clientX - bounds.left) / bounds.width;

    return ratio > EDGE_RATIO && ratio < 1 - EDGE_RATIO;
  },
  placementForEvent = function placementForEvent(
    event: DragEvent<HTMLElement>,
    bounds: DOMRect,
  ): "before" | "after" {
    const dx = event.clientX - (bounds.left + bounds.width / 2);

    if (dx < 0) {
      return "before";
    }
    return "after";
  },
  // A drop that leaves the order untouched has no visible target: the gap
  // Between two adjacent cards otherwise offers two indicators (`after` on the
  // Earlier card, `before` on the later one) that both resolve to the same
  // No-op move. For the same reason only one edge per gap is active: `before`
  // On every card plus `after` on the last card for the end position. An
  // `after` on any other card duplicates the next card's `before` (same
  // Insertion index), so dragging the 1st note between the 2nd and 3rd would
  // Otherwise offer two drop lines for one destination.
  isNoopMove = function isNoopMove({
    nodes,
    sourceId,
    targetId,
    placement,
  }: ReorderMoveOptions): boolean {
    const from = nodes.findIndex((node) => node.id === sourceId),
      to = nodes.findIndex((node) => node.id === targetId);

    if (from === -1 || to === -1) {
      return true;
    }

    {
      let value;

      if (placement === "after") {
        value = 1;
      } else {
        value = 0;
      }
      const insertAt = to + value;

      return insertAt === from || insertAt === from + 1;
    }
  },
  // Index the source would take in a sibling list after it is removed and the
  // Target edge is resolved. Keeps both the order and the drawer drops on the
  // Server's final-index contract.
  indexForDrop = function indexForDrop({
    children,
    sourceId,
    targetId,
    placement,
  }: DrawerDropOptions): number | undefined {
    const withoutSource = children.filter((child) => child.id !== sourceId),
      at = withoutSource.findIndex((child) => child.id === targetId);

    if (at === -1) {
      return undefined;
    }

    let value;
    if (placement === "after") {
      value = 1;
    } else {
      value = 0;
    }
    return at + value;
  },
  drawerRowPlacement = function drawerRowPlacement(
    event: DragEvent<HTMLElement>,
    rect: DOMRect,
  ): "before" | "after" {
    if (event.clientY - rect.top > rect.height / 2) {
      return "after";
    }
    return "before";
  },
  moveNodeToIndex = function moveNodeToIndex({
    from,
    nodes,
    placement,
    targetIndex,
  }: {
    from: number;
    nodes: DomainTypes.ShowcaseNode[];
    placement: "before" | "after";
    targetIndex: number;
  }): DomainTypes.ShowcaseNode[] {
    const insertAt = targetIndex + Number(placement === "after"),
      next = [...nodes],
      [moved] = next.splice(from, 1);
    let insertIndex = insertAt;
    if (from < insertAt) {
      insertIndex = insertAt - 1;
    }
    next.splice(insertIndex, 0, moved);
    return next;
  },
  // Drag state for one level. HTML5 `draggable`, `dataTransfer`, and the order
  // Targets mirror the old reorder hook; a container's middle adds a spring that
  // Opens its children as precise drop rows, and the owner applies the move.
  useShowcaseReorder = function useShowcaseReorder({
    nodes,
    onDragState,
    onReorder,
    onMove,
  }: {
    nodes: DomainTypes.ShowcaseNode[];
    onDragState?: (state: ShowcaseDragState | undefined) => void;
    onReorder?: (orderedIds: number[]) => void;
    onMove?: (sourceId: number, parentId: number, index: number) => void;
  }) {
    const [draggedId, setDraggedId] = useState<number | undefined>(undefined),
      [dropTarget, setDropTarget] = useState<ReorderDropTarget | undefined>(
        undefined,
      ),
      [drawerId, setDrawerId] = useState<number | undefined>(undefined),
      [springId, setSpringId] = useState<number | undefined>(undefined),
      [drawerTarget, setDrawerTarget] = useState<
        ReorderDrawerTarget | undefined
      >(undefined),
      springTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      latestNodes = useRef(nodes);

    useEffect(() => {
      latestNodes.current = nodes;
    }, [nodes]);

    useEffect(
      () => () => {
        if (springTimer.current) {
          clearTimeout(springTimer.current);
        }
        onDragState?.(undefined);
      },
      [onDragState],
    );

    // The screen owns the ancestor rail and the outcome line; one small snapshot
    // Is enough for both, and idle grids stay silent.
    useEffect(() => {
      onDragState?.({
        drawerId,
        drawerTarget,
        sourceId: draggedId,
        springId,
        target: dropTarget,
      });
    }, [draggedId, dropTarget, drawerId, drawerTarget, springId, onDragState]);

    {
      const clearSpring = function clearSpring() {
          if (springTimer.current) {
            clearTimeout(springTimer.current);
            springTimer.current = undefined;
          }
          setSpringId(undefined);
        },
        clear = function clear() {
          clearSpring();
          setDraggedId(undefined);
          setDropTarget(undefined);
          setDrawerId(undefined);
          setDrawerTarget(undefined);
        },
        clearDropTarget = function clearDropTarget() {
          setDropTarget(() => undefined);
        },
        clearSpringForNode = function clearSpringForNode(nodeId: number) {
          if (springId === nodeId) {
            clearSpring();
          }
          setDrawerTarget(undefined);
        },
        handleMiddleDragOver = function handleMiddleDragOver(
          event: DragEvent<HTMLElement>,
          nodeId: number,
        ) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";

          if (drawerId !== nodeId && springId !== nodeId) {
            startSpring(nodeId);
          }

          setDrawerTarget(undefined);
          setDropTarget({ nodeId, placement: "into" });
        },
        resolveEdgePlacement = function resolveEdgePlacement(
          event: DragEvent<HTMLElement>,
          nodeId: number,
          bounds: DOMRect,
        ): "before" | "after" | undefined {
          const placement = placementForEvent(event, bounds),
            // One indicator per gap: `after` is only active on the last card (the
            // End position). Any other `after` duplicates the next card's `before`.
            targetIndex = latestNodes.current.findIndex(
              (node) => node.id === nodeId,
            );

          if (
            placement === "after" &&
            targetIndex !== latestNodes.current.length - 1
          ) {
            return undefined;
          }

          if (
            isNoopMove({
              nodes: latestNodes.current,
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
          event: DragEvent<HTMLElement>,
          nodeId: number,
          placement: "before" | "after" | undefined,
        ) {
          if (!placement) {
            clearDropTarget();
            return;
          }

          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDropTarget((current) => {
            if (current?.nodeId === nodeId && current.placement === placement) {
              return current;
            }
            return { nodeId, placement };
          });
        },
        prepareDrawerRowDrag = function prepareDrawerRowDrag(
          event: DragEvent<HTMLElement>,
        ) {
          event.stopPropagation();
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
        },
        stopDrawerEvent = function stopDrawerEvent(
          event: DragEvent<HTMLElement>,
        ) {
          event.stopPropagation();
          event.preventDefault();
        },
        drawerRowDrop = function drawerRowDrop(
          event: DragEvent<HTMLElement>,
          childId: number,
          children: DomainTypes.ShowcaseNode[],
        ): { index: number | undefined; placement: "before" | "after" } {
          const rect = event.currentTarget.getBoundingClientRect(),
            placement = drawerRowPlacement(event, rect);
          return {
            index: indexForDrop({
              children,
              placement,
              sourceId: draggedId,
              targetId: childId,
            }),
            placement,
          };
        },
        resolveDropPlacement = function resolveDropPlacement(
          event: DragEvent<HTMLElement>,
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
          event: DragEvent<HTMLElement>,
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
        completeDrop = function completeDrop({
          children,
          placement,
          sourceId,
          targetId,
        }: {
          children: DomainTypes.ShowcaseNode[];
          placement: ReorderPlacement;
          sourceId: number;
          targetId: number;
        }) {
          if (placement === "into") {
            // A container's middle appends at the end; the drawer rows place
            // Precisely, and the card can be opened afterwards to fine-tune.
            onMove?.(sourceId, targetId, appendPositionFor(children, sourceId));
            return;
          }

          if (
            isNoopMove({
              nodes: latestNodes.current,
              placement,
              sourceId,
              targetId,
            })
          ) {
            return;
          }

          dropOrder(targetId, placement);
        },
        // The canvas scrolls inside `.screen-body`, not in the window: the columns
        // Are a viewport and the page never grows. Autoscroll therefore has to find
        // The scrollable ancestor under the pointer instead of asking `window`.
        scrollableAncestor = function scrollableAncestor(
          element: HTMLElement | undefined,
        ): HTMLElement | undefined {
          let node: HTMLElement | undefined = element;

          while (node && node !== document.body) {
            const style = getComputedStyle(node);

            if (
              (style.overflowY === "auto" || style.overflowY === "scroll") &&
              node.scrollHeight > node.clientHeight
            ) {
              return node;
            }

            node = node.parentElement ?? undefined;
          }

          return undefined;
        },
        // A drag near a scroller's edge nudges it so a destination above or below the
        // Viewport is reachable without letting go.
        nudgeScroller = function nudgeScroller({
          bottom,
          clientY,
          scroller,
          top,
        }: {
          bottom: number;
          clientY: number;
          scroller: Pick<Window, "scrollBy">;
          top: number;
        }) {
          const margin = 80;

          if (clientY < top + margin) {
            scroller.scrollBy(0, -AUTO_SCROLL_STEP);
          } else if (clientY > bottom - margin) {
            scroller.scrollBy(0, AUTO_SCROLL_STEP);
          }
        },
        autoScroll = function autoScroll(event: DragEvent<HTMLElement>) {
          const scroller = scrollableAncestor(event.currentTarget);

          if (scroller) {
            const bounds = scroller.getBoundingClientRect();
            nudgeScroller({
              bottom: bounds.bottom,
              clientY: event.clientY,
              scroller,
              top: bounds.top,
            });
            return;
          }

          if (
            typeof window.scrollBy !== "function" ||
            document.documentElement.scrollHeight <= window.innerHeight
          ) {
            return;
          }

          nudgeScroller({
            bottom: window.innerHeight,
            clientY: event.clientY,
            scroller: globalThis,
            top: 0,
          });
        },
        handleDragStart = function handleDragStart(
          event: DragEvent<HTMLElement>,
          nodeId: number,
        ) {
          event.stopPropagation();
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(nodeId));
          setDraggedId(nodeId);
          setDropTarget(undefined);
          setDrawerId(undefined);
          setDrawerTarget(undefined);
          clearSpring();
        },
        startSpring = function startSpring(nodeId: number) {
          if (springTimer.current) {
            clearTimeout(springTimer.current);
          }
          // The open drawer stays put while the new spring fills. Swapping it the
          // Moment the pointer touches another card unmounts the rows the collector
          // May still be aiming at; the 450 ms timer is the only swap point.
          setDrawerTarget(undefined);
          setSpringId(nodeId);
          springTimer.current = setTimeout(() => {
            springTimer.current = undefined;
            setSpringId(undefined);
            setDrawerId(nodeId);
          }, SPRING_DELAY_MS);
        },
        handleDragOver = function handleDragOver(
          event: DragEvent<HTMLElement>,
          nodeId: number,
          { container = false }: { container?: boolean } = {},
        ) {
          if (draggedId == undefined) {
            return;
          }

          autoScroll(event);
          const bounds = event.currentTarget.getBoundingClientRect(),
            middle =
              container && nodeId !== draggedId && isCenter(event, bounds);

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
          event: DragEvent<HTMLElement>,
          nodeId: number,
        ) {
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
          setDropTarget((current) => {
            if (current?.nodeId === nodeId) {
              return undefined;
            }
            return current;
          });
        },
        dropOrder = function dropOrder(
          targetId: number,
          placement: "before" | "after",
        ) {
          const { current } = latestNodes,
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
        handleDrop = async function handleDrop(
          event: DragEvent<HTMLElement>,
          targetId: number,
          { children = [] }: { children?: DomainTypes.ShowcaseNode[] } = {},
        ) {
          event.preventDefault();
          event.stopPropagation();
          const sourceId = draggedId,
            placement = resolveDropPlacement(event, targetId, dropTarget);

          clear();

          if (sourceId == undefined) {
            return;
          }

          completeDrop({ children, placement, sourceId, targetId });
        },
        handleDrawerDragOver = function handleDrawerDragOver(
          event: DragEvent<HTMLElement>,
          childId: number,
          {
            parentId: targetParent,
            children,
          }: {
            parentId: number | undefined;
            children: DomainTypes.ShowcaseNode[];
          },
        ) {
          if (draggedId == undefined) {
            return;
          }

          autoScroll(event);
          prepareDrawerRowDrag(event);
          const drop = drawerRowDrop(event, childId, children);

          if (drop.index == undefined) {
            return;
          }

          setDrawerTarget((current) => {
            if (
              current?.childId === childId &&
              current.parentId === targetParent &&
              current.placement === drop.placement
            ) {
              return current;
            }
            return {
              childId,
              parentId: targetParent,
              placement: drop.placement,
            };
          });
        },
        handleDrawerDrop = function handleDrawerDrop(
          event: DragEvent<HTMLElement>,
          childId: number,
          {
            parentId: targetParent,
            children,
          }: {
            parentId: number | undefined;
            children: DomainTypes.ShowcaseNode[];
          },
        ) {
          if (draggedId == undefined) {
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

          if (index == undefined || targetParent == undefined) {
            return;
          }

          onMove?.(draggedId, targetParent, index);
        },
        // The drawer's own surface (title, padding, gaps between rows): dropping here
        // Appends to the open grouping, the same promise an early release on the card
        // Makes. Rows stop propagation, so they keep their precise before/after.
        handleDrawerSurfaceDragOver = function handleDrawerSurfaceDragOver(
          event: DragEvent<HTMLElement>,
          _options: { children?: DomainTypes.ShowcaseNode[] } = {},
        ) {
          if (draggedId == undefined) {
            return;
          }

          event.stopPropagation();
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDrawerTarget((current) => {
            if (
              current != undefined &&
              current.childId == undefined &&
              current.parentId === drawerId &&
              current.placement === "into"
            ) {
              return current;
            }
            return {
              childId: undefined,
              parentId: drawerId,
              placement: "into",
            };
          });
        },
        handleDrawerSurfaceDrop = function handleDrawerSurfaceDrop(
          event: DragEvent<HTMLElement>,
          { children = [] }: { children?: DomainTypes.ShowcaseNode[] } = {},
        ) {
          if (draggedId == undefined) {
            return;
          }

          event.stopPropagation();
          event.preventDefault();
          const sourceId = draggedId,
            targetParent = drawerId;

          clear();

          if (targetParent != undefined) {
            onMove?.(
              sourceId,
              targetParent,
              appendPositionFor(children, sourceId),
            );
          }
        },
        handleDrawerIntoDragOver = function handleDrawerIntoDragOver(
          event: DragEvent<HTMLElement>,
          parentId: number,
        ) {
          if (draggedId == undefined) {
            return;
          }

          autoScroll(event);
          event.stopPropagation();
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDrawerTarget((current) => {
            if (
              current?.childId === parentId &&
              current.parentId === parentId &&
              current.placement === "into"
            ) {
              return current;
            }
            return { childId: parentId, parentId, placement: "into" };
          });
        },
        handleDrawerIntoDrop = function handleDrawerIntoDrop(
          event: DragEvent<HTMLElement>,
          parentId: number,
          { children = [] }: { children?: DomainTypes.ShowcaseNode[] } = {},
        ) {
          if (draggedId == undefined) {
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

      // Escape steps out one layer at a time: the open drawer first (the drag goes
      // On), then the drag itself. The browser still ends the native drag, but
      // Nothing is left armed in the canvas.
      useEffect(() => {
        if (draggedId == undefined) {
          return;
        }

        const handleKeyDown = function handleKeyDown(event: KeyboardEvent) {
          if (event.key !== "Escape") {
            return;
          }

          event.preventDefault();

          if (drawerId != undefined) {
            setDrawerId(undefined);
            setDrawerTarget(undefined);
            setDropTarget(undefined);
            return;
          }

          clear();
        };

        addEventListener("keydown", handleKeyDown);
        return () => removeEventListener("keydown", handleKeyDown);
      }, [draggedId, drawerId]);

      return {
        clear,
        draggedId,
        drawerId,
        drawerTarget,
        dropTarget,
        handleDragLeave,
        handleDragOver,
        handleDragStart,
        handleDrawerDragOver,
        handleDrawerDrop,
        handleDrawerIntoDragOver,
        handleDrawerIntoDrop,
        handleDrawerSurfaceDragOver,
        handleDrawerSurfaceDrop,
        handleDrop,
        springId,
      };
    }
  };

type ReorderPlacement = "before" | "after" | "into";

interface ReorderDropTarget {
  nodeId: number;
  placement: ReorderPlacement;
}

interface ReorderDrawerTarget {
  childId: number | undefined;
  parentId: number | undefined;
  placement: ReorderPlacement;
}

interface ShowcaseDragState {
  sourceId: number | undefined;
  target: ReorderDropTarget | undefined;
  drawerId: number | undefined;
  drawerTarget: ReorderDrawerTarget | undefined;
  springId: number | undefined;
}

export default useShowcaseReorder;
