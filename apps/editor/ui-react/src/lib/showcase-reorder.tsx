import { useEffect, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import showcaseTreeModule from "./showcase-tree";

interface DropTargetOptions {
  readonly placement: string;
  readonly sourceId: number | undefined;
  readonly targetId: number;
}

interface ReorderMoveOptions extends DropTargetOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
}

interface DrawerDropOptions extends DropTargetOptions {
  readonly children: readonly DomainTypes.ShowcaseNode[];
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
    event: LockedReactDragEvent<LockedHTMLElement>,
    bounds: LockedDOMRect,
  ): boolean {
    if (bounds.width <= 0) {
      return false;
    }

    const ratio = (event.clientX - bounds.left) / bounds.width;

    return ratio > EDGE_RATIO && ratio < 1 - EDGE_RATIO;
  },
  placementForEvent = function placementForEvent(
    event: LockedReactDragEvent<LockedHTMLElement>,
    bounds: LockedDOMRect,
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
      const value = Number(placement === "after"),
        insertAt = to + value;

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

    return at + Number(placement === "after");
  },
  drawerRowPlacement = function drawerRowPlacement(
    event: LockedReactDragEvent<LockedHTMLElement>,
    rect: LockedDOMRect,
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
    readonly from: number;
    readonly nodes: readonly DomainTypes.ShowcaseNode[];
    readonly placement: "before" | "after";
    readonly targetIndex: number;
  }): readonly DomainTypes.ShowcaseNode[] {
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
  prepareDrawerRowDrag = function prepareDrawerRowDrag(
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
    event.stopPropagation();
    event.preventDefault();
    Reflect.set(event.dataTransfer, "dropEffect", "move");
  },
  stopDrawerEvent = function stopDrawerEvent(
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
    event.stopPropagation();
    event.preventDefault();
  },
  // The canvas scrolls inside `.screen-body`, not in the window: the columns
  // Are a viewport and the page never grows. Autoscroll therefore has to find
  // The scrollable ancestor under the pointer instead of asking `window`.
  scrollableAncestor = function scrollableAncestor(
    element: LockedHTMLElement | undefined,
  ): HTMLElement | undefined {
    let node: LockedHTMLElement | undefined = element;

    while (node && node !== document.body) {
      const style = getComputedStyle(domTypeGuards.requireElement(node));

      if (
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        node.scrollHeight > node.clientHeight
      ) {
        return domTypeGuards.requireHTMLElement(node);
      }

      node = node.parentElement ?? undefined;
    }

    return undefined;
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
    readonly nodes: readonly DomainTypes.ShowcaseNode[];
    readonly onDragState?: (state?: ShowcaseDragState) => void;
    readonly onReorder?: (orderedIds: readonly number[]) => void;
    readonly onMove?: (
      sourceId: number,
      parentId: number,
      index: number,
    ) => void;
  }): {
    clear: () => void;
    draggedId: number | undefined;
    drawerId: number | undefined;
    drawerTarget: ReorderDrawerTarget | undefined;
    dropTarget: ReorderDropTarget | undefined;
    handleDragLeave: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      nodeId: number,
    ) => void;
    handleDragOver: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      nodeId: number,
      { container }?: { readonly container?: boolean },
    ) => void;
    handleDragStart: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      nodeId: number,
    ) => void;
    handleDrawerDragOver: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      childId: number,
      options: {
        readonly parentId: number | undefined;
        readonly children: readonly DomainTypes.ShowcaseNode[];
      },
    ) => void;
    handleDrawerDrop: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      childId: number,
      options: {
        readonly parentId: number | undefined;
        readonly children: readonly DomainTypes.ShowcaseNode[];
      },
    ) => void;
    handleDrawerIntoDragOver: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      parentId: number,
    ) => void;
    handleDrawerIntoDrop: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      parentId: number,
      {
        children,
      }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
    ) => void;
    handleDrawerSurfaceDragOver: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      _options?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
    ) => void;
    handleDrawerSurfaceDrop: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      {
        children,
      }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
    ) => void;
    handleDrop: (
      event: LockedReactDragEvent<LockedHTMLElement>,
      targetId: number,
      {
        children,
      }?: { readonly children?: readonly DomainTypes.ShowcaseNode[] },
    ) => void;
    springId: number | undefined;
  } {
    const [draggedId, setDraggedId] = useState<number | undefined>(),
      [dropTarget, setDropTarget] = useState<ReorderDropTarget | undefined>(),
      [drawerId, setDrawerId] = useState<number | undefined>(),
      [springId, setSpringId] = useState<number | undefined>(),
      [drawerTarget, setDrawerTarget] = useState<
        ReorderDrawerTarget | undefined
      >(),
      springTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      latestNodes = useRef(nodes);

    useEffect(() => {
      latestNodes.current = nodes;
    }, [nodes]);

    useEffect(() => {
      const returnValue = (): void => {
        if (springTimer.current) {
          clearTimeout(springTimer.current);
        }
        onDragState?.();
      };
      return returnValue;
    }, [onDragState]);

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
      const clearSpring = function clearSpring(): void {
          if (springTimer.current) {
            clearTimeout(springTimer.current);
            springTimer.current = undefined;
          }
          setSpringId(undefined);
        },
        clear = function clear(): void {
          clearSpring();
          setDraggedId(undefined);
          setDropTarget(undefined);
          setDrawerId(undefined);
          setDrawerTarget(undefined);
        },
        clearDropTarget = function clearDropTarget(): void {
          setDropTarget((): undefined => {});
        },
        clearSpringForNode = function clearSpringForNode(nodeId: number): void {
          if (springId === nodeId) {
            clearSpring();
          }
          setDrawerTarget(undefined);
        },
        startSpring = function startSpring(nodeId: number): void {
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
        drawerRowDrop = function drawerRowDrop(
          event: LockedReactDragEvent<LockedHTMLElement>,
          childId: number,
          children: readonly DomainTypes.ShowcaseNode[],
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
        dropOrder = function dropOrder(
          targetId: number,
          placement: "before" | "after",
        ): void {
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
        // A drag near a scroller's edge nudges it so a destination above or below the
        // Viewport is reachable without letting go.
        nudgeScroller = function nudgeScroller({
          bottom,
          clientY,
          scroller,
          top,
        }: {
          readonly bottom: number;
          readonly clientY: number;
          readonly scroller: Readonly<Pick<Window, "scrollBy">>;
          readonly top: number;
        }): void {
          const margin = 80;

          if (clientY < top + margin) {
            scroller.scrollBy(0, -AUTO_SCROLL_STEP);
          } else if (clientY > bottom - margin) {
            scroller.scrollBy(0, AUTO_SCROLL_STEP);
          }
        },
        autoScroll = function autoScroll(
          event: LockedReactDragEvent<LockedHTMLElement>,
        ): void {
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
          setDropTarget((current): ReorderDropTarget | undefined => {
            if (current?.nodeId === nodeId) {
              return undefined;
            }
            return current;
          });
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
        handleDrawerDragOver = function handleDrawerDragOver(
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

          autoScroll(event);
          prepareDrawerRowDrag(event);
          const drop = drawerRowDrop(event, childId, children);

          if (drop.index === undefined) {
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
        // The drawer's own surface (title, padding, gaps between rows): dropping here
        // Appends to the open grouping, the same promise an early release on the card
        // Makes. Rows stop propagation, so they keep their precise before/after.
        handleDrawerSurfaceDragOver = function handleDrawerSurfaceDragOver(
          event: LockedReactDragEvent<LockedHTMLElement>,
          _options: {
            readonly children?: readonly DomainTypes.ShowcaseNode[];
          } = {},
        ): void {
          if (draggedId === undefined) {
            return;
          }

          event.stopPropagation();
          event.preventDefault();
          Reflect.set(event.dataTransfer, "dropEffect", "move");
          setDrawerTarget((current) => {
            if (
              current !== undefined &&
              current.childId === undefined &&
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
        handleDrawerIntoDragOver = function handleDrawerIntoDragOver(
          event: LockedReactDragEvent<LockedHTMLElement>,
          parentId: number,
        ): void {
          if (draggedId === undefined) {
            return;
          }

          autoScroll(event);
          event.stopPropagation();
          event.preventDefault();
          Reflect.set(event.dataTransfer, "dropEffect", "move");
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

      // Escape steps out one layer at a time: the open drawer first (the drag goes
      // On), then the drag itself. The browser still ends the native drag, but
      // Nothing is left armed in the canvas.
      useEffect(() => {
        const handleKeyDown = function handleKeyDown(
          event: LockedDOMKeyboardEvent,
        ): void {
          if (event.key !== "Escape") {
            return;
          }

          event.preventDefault();

          if (drawerId !== undefined) {
            setDrawerId(undefined);
            setDrawerTarget(undefined);
            setDropTarget(undefined);
            return;
          }

          clear();
        };

        if (draggedId !== undefined) {
          addEventListener("keydown", handleKeyDown);
        }
        return (): void => {
          removeEventListener("keydown", handleKeyDown);
        };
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
  readonly nodeId: number;
  readonly placement: ReorderPlacement;
}

interface ReorderDrawerTarget {
  readonly childId: number | undefined;
  readonly parentId: number | undefined;
  readonly placement: ReorderPlacement;
}

interface ShowcaseDragState {
  readonly sourceId: number | undefined;
  readonly target: ReorderDropTarget | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly springId: number | undefined;
}

export default useShowcaseReorder;
