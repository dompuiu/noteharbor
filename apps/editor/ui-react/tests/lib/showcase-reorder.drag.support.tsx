import { act } from "@testing-library/react";
import { expect } from "vitest";
import showcaseReorderSupport from "./showcase-reorder.support";
import type useShowcaseReorder from "../../src/lib/showcase-reorder";

type ShowcaseReorderController = Readonly<
  ReturnType<typeof useShowcaseReorder>
>;

interface ReorderResult {
  readonly current: ShowcaseReorderController;
}
const {
    CLEAR_CONTAINER_CLIENT_X,
    CONTAINER_CLIENT_X,
    DRAWER_AFTER_ROW_CLIENT_Y,
    EDGE_INSIDE_CLIENT_X,
    EDGE_OUTSIDE_CLIENT_X,
    FIFTH_NODE_ID,
    FOURTH_NODE_ID,
    THIRD_NODE_ID,
    UNKNOWN_NODE_ID,
    advance,
    dragEvent,
    nodes,
    pressEscape,
  } = showcaseReorderSupport,
  containerDragOver = function containerDragOver(
    result: ReorderResult,
    clientX: number,
    nodeId: number,
  ): void {
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX }), nodeId, {
        container: true,
      });
    });
  },
  startAndEdgeDrag = function startAndEdgeDrag(result: ReorderResult): void {
    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    containerDragOver(result, EDGE_OUTSIDE_CLIENT_X, 2);
  },
  openSpringOnContainer = function openSpringOnContainer(
    result: ReorderResult,
    nodeId: number,
  ): void {
    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    containerDragOver(result, CONTAINER_CLIENT_X, nodeId);
  },
  advanceAndExpectDrawer = function advanceAndExpectDrawer(
    result: ReorderResult,
    nodeId: number,
  ): void {
    advance();

    expect(result.current.drawerId).toBe(nodeId);
  },
  closeDrawerWithEscape = function closeDrawerWithEscape(
    result: ReorderResult,
  ): void {
    pressEscape();

    expect(result.current.drawerId).toBeUndefined();
    expect(result.current.draggedId).toBe(1);
  },
  expectEdgeDropPlacement = function expectEdgeDropPlacement(
    result: ReorderResult,
  ): void {
    startAndEdgeDrag(result);

    expect(result.current.dropTarget).toBeUndefined();

    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientX: EDGE_INSIDE_CLIENT_X }),
        THIRD_NODE_ID,
      );
    });

    expect(result.current.dropTarget).toStrictEqual({
      nodeId: 3,
      placement: "after",
    });
  },
  dragLeaveToChild = function dragLeaveToChild(
    result: ReorderResult,
    nodeId: number,
  ): void {
    const cell = document.createElement("div"),
      child = document.createElement("span");
    cell.append(child);
    act(() => {
      result.current.handleDragLeave(
        dragEvent({ currentTarget: cell, relatedTarget: child }),
        nodeId,
      );
    });
  },
  dropAndExpectReorder = function dropAndExpectReorder(
    result: ReorderResult,
    onReorder: unknown,
  ): void {
    act(() => {
      result.current.handleDrop(
        dragEvent({ clientX: EDGE_INSIDE_CLIENT_X }),
        THIRD_NODE_ID,
      );
    });

    expect(onReorder).toHaveBeenCalledWith([2, THIRD_NODE_ID, 1]);
  },
  hoverContainerPair = function hoverContainerPair(
    result: ReorderResult,
  ): void {
    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientX: 50 }),
        FOURTH_NODE_ID,
        { container: true },
      );
      result.current.handleDragOver(dragEvent({ clientX: 50 }), FIFTH_NODE_ID, {
        container: true,
      });
    });
  },
  leaveContainerAndExpectCleared = function leaveContainerAndExpectCleared(
    result: ReorderResult,
  ): void {
    containerDragOver(result, CONTAINER_CLIENT_X, FIFTH_NODE_ID);
    act(() => {
      result.current.handleDragLeave(dragEvent(), FIFTH_NODE_ID);
    });

    expect(result.current.springId).toBeUndefined();
  },
  expectSpringClearsOnLeave = function expectSpringClearsOnLeave(
    result: ReorderResult,
  ): void {
    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    hoverContainerPair(result);

    expect(result.current.springId).toBe(FIFTH_NODE_ID);

    containerDragOver(result, CLEAR_CONTAINER_CLIENT_X, FIFTH_NODE_ID);

    expect(result.current.springId).toBeUndefined();

    leaveContainerAndExpectCleared(result);
  },
  expectContainerDrawerOpens = function expectContainerDrawerOpens(
    result: ReorderResult,
  ): void {
    containerDragOver(result, CONTAINER_CLIENT_X, FIFTH_NODE_ID);
    advance();

    expect(result.current.drawerId).toBe(FIFTH_NODE_ID);
  },
  dragLeaveChildThenSelf = function dragLeaveChildThenSelf(
    result: ReorderResult,
    nodeId: number,
  ): void {
    const cell = document.createElement("div"),
      child = document.createElement("span");
    cell.append(child);
    act(() => {
      result.current.handleDragLeave(
        dragEvent({ currentTarget: cell, relatedTarget: child }),
        nodeId,
      );
      result.current.handleDragLeave(
        dragEvent({ currentTarget: cell }),
        nodeId,
      );
    });
  },
  armContainerDrawer = function armContainerDrawer(
    result: ReorderResult,
    dragNodeId: number,
  ): void {
    act(() => {
      result.current.handleDragStart(dragEvent(), dragNodeId);
    });
    containerDragOver(result, CONTAINER_CLIENT_X, FIFTH_NODE_ID);
    advance();
  },
  drawerRowDragOver = function drawerRowDragOver(
    result: ReorderResult,
    clientY: number,
    childId: number,
  ): void {
    act(() => {
      result.current.handleDrawerDragOver(dragEvent({ clientY }), childId, {
        children: nodes,
        parentId: FIFTH_NODE_ID,
      });
    });
  },
  drawerRowRehoverAndUnknown = function drawerRowRehoverAndUnknown(
    result: ReorderResult,
  ): void {
    act(() => {
      result.current.handleDrawerDragOver(
        dragEvent({ clientY: 80 }),
        THIRD_NODE_ID,
        { children: nodes, parentId: FIFTH_NODE_ID },
      );
      result.current.handleDrawerDragOver(dragEvent(), UNKNOWN_NODE_ID, {
        children: nodes,
        parentId: FIFTH_NODE_ID,
      });
    });
  },
  expectDrawerRowDragTargets = function expectDrawerRowDragTargets(
    result: ReorderResult,
  ): void {
    drawerRowDragOver(result, DRAWER_AFTER_ROW_CLIENT_Y, THIRD_NODE_ID);

    expect(result.current.drawerTarget).toStrictEqual({
      childId: 3,
      parentId: 5,
      placement: "after",
    });

    drawerRowRehoverAndUnknown(result);

    expect(result.current.drawerTarget?.childId).toBe(THIRD_NODE_ID);
  },
  surfaceAndIntoDragOver = function surfaceAndIntoDragOver(
    result: ReorderResult,
  ): void {
    act(() => {
      result.current.handleDrawerSurfaceDragOver(dragEvent());
      result.current.handleDrawerSurfaceDragOver(dragEvent());
      result.current.handleDrawerIntoDragOver(dragEvent(), FIFTH_NODE_ID);
      result.current.handleDrawerIntoDragOver(dragEvent(), FIFTH_NODE_ID);
    });
  },
  dropIntoDrawer = function dropIntoDrawer(
    result: ReorderResult,
    nodeId: number,
  ): void {
    act(() => {
      result.current.handleDrawerIntoDrop(dragEvent(), nodeId, {
        children: nodes,
      });
    });
  },
  armAndDropDrawerRow = function armAndDropDrawerRow(
    result: ReorderResult,
    clientY: number,
    childId: number,
  ): void {
    armContainerDrawer(result, 1);
    act(() => {
      result.current.handleDrawerDrop(dragEvent({ clientY }), childId, {
        children: nodes,
        parentId: FIFTH_NODE_ID,
      });
    });
  },
  armAndDropDrawerSurface = function armAndDropDrawerSurface(
    result: ReorderResult,
  ): void {
    armContainerDrawer(result, 1);
    act(() => {
      result.current.handleDrawerSurfaceDrop(dragEvent(), {
        children: nodes,
      });
    });
  },
  showcaseReorderDragSupport = {
    advanceAndExpectDrawer,
    armAndDropDrawerRow,
    armAndDropDrawerSurface,
    armContainerDrawer,
    closeDrawerWithEscape,
    containerDragOver,
    dragLeaveChildThenSelf,
    dragLeaveToChild,
    drawerRowDragOver,
    drawerRowRehoverAndUnknown,
    dropAndExpectReorder,
    dropIntoDrawer,
    expectContainerDrawerOpens,
    expectDrawerRowDragTargets,
    expectEdgeDropPlacement,
    expectSpringClearsOnLeave,
    hoverContainerPair,
    openSpringOnContainer,
    surfaceAndIntoDragOver,
  };

export default showcaseReorderDragSupport;
