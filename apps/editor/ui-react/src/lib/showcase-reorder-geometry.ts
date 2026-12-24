import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";

interface DropTargetOptions {
  readonly placement: string;
  readonly sourceId: number | undefined;
  readonly targetId: number;
}

interface ReorderMoveOptions extends DropTargetOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
}

interface MoveNodeToIndexOptions {
  readonly from: number;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly placement: "before" | "after";
  readonly targetIndex: number;
}

interface DrawerDropOptions extends DropTargetOptions {
  readonly children: readonly DomainTypes.ShowcaseNode[];
}

// A grid cell has no single before/after edge, so compare the pointer to the
// Cell centre horizontally: the edges reorder, and the middle of a container
// Opens it for nesting. The order indicator stays a vertical line in the
// Column gap, never above or below a card.
const EDGE_RATIO = 0.24,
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
  }: MoveNodeToIndexOptions): readonly DomainTypes.ShowcaseNode[] {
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
  scrollWindowForDrag = function scrollWindowForDrag(
    event: LockedReactDragEvent<LockedHTMLElement>,
  ): void {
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
    scrollWindowForDrag(event);
  },
  showcaseReorderGeometryModule = {
    SPRING_DELAY_MS,
    autoScroll,
    drawerRowPlacement,
    indexForDrop,
    isCenter,
    isNoopMove,
    moveNodeToIndex,
    placementForEvent,
    prepareDrawerRowDrag,
    stopDrawerEvent,
  };

export default showcaseReorderGeometryModule;
