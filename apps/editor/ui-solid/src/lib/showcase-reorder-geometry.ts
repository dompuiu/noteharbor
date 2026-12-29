/* oxlint-disable eslint/max-lines-per-function -- The showcase-reorder-geometry module keeps the ported React structure and co-located handlers. */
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
const EDGE_RATIOSolid = 0.24,
  SPRING_DELAY_MSSolid = 450,
  AUTO_SCROLL_STEPSolid = 18,
  isCenterSolid = function isCenterSolid(
    eventSolid: LockedShowcaseDragEvent,
    boundsSolid: LockedDOMRect,
  ): boolean {
    if (boundsSolid.width <= 0) {
      return false;
    }

    const ratioSolid =
      (eventSolid.clientX - boundsSolid.left) / boundsSolid.width;

    return ratioSolid > EDGE_RATIOSolid && ratioSolid < 1 - EDGE_RATIOSolid;
  },
  placementForEventSolid = function placementForEventSolid(
    eventSolid: LockedShowcaseDragEvent,
    boundsSolid: LockedDOMRect,
  ): "before" | "after" {
    const dxSolid =
      eventSolid.clientX - (boundsSolid.left + boundsSolid.width / 2);

    if (dxSolid < 0) {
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
  isNoopMoveSolid = function isNoopMoveSolid({
    nodes: nodesSolid,
    sourceId: sourceIdSolid,
    targetId: targetIdSolid,
    placement: placementSolid,
  }: ReorderMoveOptions): boolean {
    const fromSolid = nodesSolid.findIndex(
        (nodeSolid) => nodeSolid.id === sourceIdSolid,
      ),
      toSolid = nodesSolid.findIndex(
        (nodeSolid) => nodeSolid.id === targetIdSolid,
      );

    if (fromSolid === -1 || toSolid === -1) {
      return true;
    }

    {
      const valueSolid = Number(placementSolid === "after"),
        insertAtSolid = toSolid + valueSolid;

      return insertAtSolid === fromSolid || insertAtSolid === fromSolid + 1;
    }
  },
  // Index the source would take in a sibling list after it is removed and the
  // Target edge is resolved. Keeps both the order and the drawer drops on the
  // Server's final-index contract.
  indexForDropSolid = function indexForDropSolid({
    children: childrenSolid,
    sourceId: sourceIdSolid,
    targetId: targetIdSolid,
    placement: placementSolid,
  }: DrawerDropOptions): number | undefined {
    const withoutSourceSolid = childrenSolid.filter(
        (childSolid) => childSolid.id !== sourceIdSolid,
      ),
      atSolid = withoutSourceSolid.findIndex(
        (childSolid) => childSolid.id === targetIdSolid,
      );

    if (atSolid === -1) {
      return undefined;
    }

    return atSolid + Number(placementSolid === "after");
  },
  drawerRowPlacementSolid = function drawerRowPlacementSolid(
    eventSolid: LockedShowcaseDragEvent,
    rectSolid: LockedDOMRect,
  ): "before" | "after" {
    if (eventSolid.clientY - rectSolid.top > rectSolid.height / 2) {
      return "after";
    }
    return "before";
  },
  moveNodeToIndexSolid = function moveNodeToIndexSolid({
    from: fromSolid,
    nodes: nodesSolid,
    placement: placementSolid,
    targetIndex: targetIndexSolid,
  }: MoveNodeToIndexOptions): readonly DomainTypes.ShowcaseNode[] {
    const insertAtSolid = targetIndexSolid + Number(placementSolid === "after"),
      nextSolid = [...nodesSolid],
      [movedSolid] = nextSolid.splice(fromSolid, 1);
    let insertIndexSolid = insertAtSolid;
    if (fromSolid < insertAtSolid) {
      insertIndexSolid = insertAtSolid - 1;
    }
    nextSolid.splice(insertIndexSolid, 0, movedSolid);
    return nextSolid;
  },
  prepareDrawerRowDragSolid = function prepareDrawerRowDragSolid(
    eventSolid: LockedShowcaseDragEvent,
  ): void {
    eventSolid.stopPropagation();
    eventSolid.preventDefault();
    Reflect.set(eventSolid.dataTransfer, "dropEffect", "move");
  },
  stopDrawerEventSolid = function stopDrawerEventSolid(
    eventSolid: LockedShowcaseDragEvent,
  ): void {
    eventSolid.stopPropagation();
    eventSolid.preventDefault();
  },
  // The canvas scrolls inside `.screen-body`, not in the window: the columns
  // Are a viewport and the page never grows. Autoscroll therefore has to find
  // The scrollable ancestor under the pointer instead of asking `window`.
  scrollableAncestorSolid = function scrollableAncestorSolid(
    elementSolid: LockedHTMLElement | undefined,
  ): HTMLElement | undefined {
    let nodeSolid: LockedHTMLElement | undefined = elementSolid;

    while (nodeSolid && nodeSolid !== document.body) {
      const styleSolid = getComputedStyle(
        domTypeGuards.requireElement(nodeSolid),
      );

      if (
        (styleSolid.overflowY === "auto" ||
          styleSolid.overflowY === "scroll") &&
        nodeSolid.scrollHeight > nodeSolid.clientHeight
      ) {
        return domTypeGuards.requireHTMLElement(nodeSolid);
      }

      nodeSolid = nodeSolid.parentElement ?? undefined;
    }

    return undefined;
  },
  // A drag near a scroller's edge nudges it so a destination above or below the
  // Viewport is reachable without letting go.
  nudgeScrollerSolid = function nudgeScrollerSolid({
    bottom: bottomSolid,
    clientY: clientYSolid,
    scroller: scrollerSolid,
    top: topSolid,
  }: {
    readonly bottom: number;
    readonly clientY: number;
    readonly scroller: Readonly<Pick<Window, "scrollBy">>;
    readonly top: number;
  }): void {
    const marginSolid = 80;

    if (clientYSolid < topSolid + marginSolid) {
      scrollerSolid.scrollBy(0, -AUTO_SCROLL_STEPSolid);
    } else if (clientYSolid > bottomSolid - marginSolid) {
      scrollerSolid.scrollBy(0, AUTO_SCROLL_STEPSolid);
    }
  },
  scrollWindowForClientYSolid = function scrollWindowForClientYSolid(
    clientYSolid: number,
  ): void {
    if (
      typeof window.scrollBy !== "function" ||
      document.documentElement.scrollHeight <= window.innerHeight
    ) {
      return;
    }
    nudgeScrollerSolid({
      bottom: window.innerHeight,
      clientY: clientYSolid,
      scroller: globalThis,
      top: 0,
    });
  },
  autoScrollSolid = function autoScrollSolid(
    eventSolid: LockedShowcaseDragEvent,
  ): void {
    const { clientY: clientYSolid, currentTarget: currentTargetSolid } =
        eventSolid,
      scrollerSolid = scrollableAncestorSolid(currentTargetSolid),
      boundsSolid = scrollerSolid?.getBoundingClientRect();
    if (scrollerSolid && boundsSolid) {
      nudgeScrollerSolid({
        bottom: boundsSolid.bottom,
        clientY: clientYSolid,
        scroller: scrollerSolid,
        top: boundsSolid.top,
      });
      return;
    }
    scrollWindowForClientYSolid(clientYSolid);
  },
  showcaseReorderGeometryModuleSolid = {
    SPRING_DELAY_MS: SPRING_DELAY_MSSolid,
    autoScroll: autoScrollSolid,
    drawerRowPlacement: drawerRowPlacementSolid,
    indexForDrop: indexForDropSolid,
    isCenter: isCenterSolid,
    isNoopMove: isNoopMoveSolid,
    moveNodeToIndex: moveNodeToIndexSolid,
    placementForEvent: placementForEventSolid,
    prepareDrawerRowDrag: prepareDrawerRowDragSolid,
    stopDrawerEvent: stopDrawerEventSolid,
  };

export default showcaseReorderGeometryModuleSolid;
