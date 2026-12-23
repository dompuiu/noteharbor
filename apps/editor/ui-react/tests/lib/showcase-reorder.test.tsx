import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useShowcaseReorder from "../../src/lib/showcase-reorder";

type ShowcaseReorderController = Readonly<
  ReturnType<typeof useShowcaseReorder>
>;

interface ReorderResult {
  readonly current: ShowcaseReorderController;
}

const { makeShowcaseNode } = fixturesModule,
  THIRD_NODE_ID = 3,
  FOURTH_NODE_ID = 4,
  FIFTH_NODE_ID = 5,
  UNKNOWN_NODE_ID = 99,
  DEFAULT_RECT_WIDTH = 100,
  DEFAULT_RECT_HEIGHT = 100,
  DRAWER_SPRING_DELAY_MS = 450,
  DOCUMENT_SCROLL_HEIGHT = 5000,
  WINDOW_INNER_HEIGHT = 500,
  AUTO_SCROLL_STEP = 18,
  CONTAINER_CLIENT_X = 50,
  EDGE_OUTSIDE_CLIENT_X = 120,
  EDGE_INSIDE_CLIENT_X = 80,
  CLEAR_CONTAINER_CLIENT_X = 10,
  DRAWER_AFTER_ROW_CLIENT_Y = 80,
  DRAWER_TOP_ROW_CLIENT_Y = 10,
  AUTO_SCROLL_TOP_CLIENT_Y = 10,
  AUTO_SCROLL_BOTTOM_CLIENT_Y = 90,
  AUTO_SCROLL_WINDOW_BOTTOM_CLIENT_Y = 450,
  rect = function rect(): DOMRect {
    return {
      bottom: DEFAULT_RECT_HEIGHT,
      height: DEFAULT_RECT_HEIGHT,
      left: 0,
      right: DEFAULT_RECT_WIDTH,
      toJSON: () => ({}),
      top: 0,
      width: DEFAULT_RECT_WIDTH,
      x: 0,
      y: 0,
    };
  },
  isDragEvent = function isDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "currentTarget" in value &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  dragEvent = function dragEvent({
    clientX = 0,
    clientY = 0,
    currentTarget = document.createElement("div"),
    relatedTarget,
  }: {
    readonly clientX?: number;
    readonly clientY?: number;
    readonly currentTarget?: LockedHTMLElement;
    readonly relatedTarget?: LockedEventTarget;
  } = {}): LockedReactDragEvent<LockedHTMLElement> {
    const element = currentTarget,
      event = {
        clientX,
        clientY,
        currentTarget: element,
        dataTransfer: {
          dropEffect: "",
          effectAllowed: "",
          setData: vi.fn<() => void>(),
        },
        preventDefault: vi.fn<() => void>(),
        relatedTarget,
        stopPropagation: vi.fn<() => void>(),
      };
    Reflect.set(element, "getBoundingClientRect", () => rect());
    if (!isDragEvent(event)) {
      throw new TypeError("Expected a drag event");
    }
    return event;
  },
  node = function node(
    id: number,
    overrides: Readonly<Partial<DomainTypes.ShowcaseNode>> = {},
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note_id: id,
      ...overrides,
    });
  },
  advance = function advance(): void {
    act(() => {
      vi.advanceTimersByTime(DRAWER_SPRING_DELAY_MS);
    });
  },
  nodes = [node(1), node(2), node(THIRD_NODE_ID)],
  originalScrollHeight = Object.getOwnPropertyDescriptor(
    document.documentElement,
    "scrollHeight",
  ),
  originalInnerHeight = Object.getOwnPropertyDescriptor(
    globalThis,
    "innerHeight",
  ),
  pressEscape = function pressEscape(): void {
    act(() => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
  },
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
    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    containerDragOver(result, EDGE_OUTSIDE_CLIENT_X, 2);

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

    containerDragOver(result, CONTAINER_CLIENT_X, FIFTH_NODE_ID);
    act(() => {
      result.current.handleDragLeave(dragEvent(), FIFTH_NODE_ID);
    });

    expect(result.current.springId).toBeUndefined();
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
  scrollableScroller = function scrollableScroller(): {
    scrollBy: Mock;
    scroller: HTMLDivElement;
  } {
    const scrollBy = vi.fn(),
      scroller = document.createElement("div");
    Object.defineProperties(scroller, {
      clientHeight: {
        configurable: true,
        value: 100,
      },
      scrollHeight: {
        configurable: true,
        value: 500,
      },
    });
    scroller.style.overflowY = "auto";
    Reflect.set(scroller, "scrollBy", scrollBy);
    scroller.getBoundingClientRect = (): DOMRect => rect();
    return { scrollBy, scroller };
  },
  stubWindowAutoScroll = function stubWindowAutoScroll(): Mock {
    const windowScroll = vi.fn();
    vi.stubGlobal("scrollBy", windowScroll);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      DOCUMENT_SCROLL_HEIGHT,
    );
    vi.spyOn(globalThis, "innerHeight", "get").mockReturnValue(
      WINDOW_INNER_HEIGHT,
    );
    return windowScroll;
  },
  autoScrollFixture = function autoScrollFixture(): {
    card: HTMLDivElement;
    scrollBy: Mock;
    windowScroll: Mock;
  } {
    const { scrollBy, scroller } = scrollableScroller(),
      card = document.createElement("div");

    scroller.append(card);
    document.body.append(scroller);
    {
      const windowScroll = stubWindowAutoScroll();
      return { card, scrollBy, windowScroll };
    }
  },
  expectCardAutoScroll = function expectCardAutoScroll(
    result: ReorderResult,
    card: LockedHTMLElement,
    scrollBy: unknown,
  ): void {
    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientY: AUTO_SCROLL_TOP_CLIENT_Y, currentTarget: card }),
        FOURTH_NODE_ID,
      );
    });

    expect(scrollBy).toHaveBeenCalledWith(0, -AUTO_SCROLL_STEP);

    act(() => {
      result.current.handleDragOver(
        dragEvent({
          clientY: AUTO_SCROLL_BOTTOM_CLIENT_Y,
          currentTarget: card,
        }),
        FOURTH_NODE_ID,
      );
    });

    expect(scrollBy).toHaveBeenLastCalledWith(0, AUTO_SCROLL_STEP);
  },
  expectWindowFallbackScroll = function expectWindowFallbackScroll(
    result: ReorderResult,
    windowScroll: unknown,
  ): void {
    const plain = document.createElement("div");
    document.body.append(plain);
    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientY: AUTO_SCROLL_TOP_CLIENT_Y, currentTarget: plain }),
        FOURTH_NODE_ID,
      );
      result.current.handleDragOver(
        dragEvent({
          clientY: AUTO_SCROLL_WINDOW_BOTTOM_CLIENT_Y,
          currentTarget: plain,
        }),
        FOURTH_NODE_ID,
      );
    });

    expect(windowScroll).toHaveBeenCalledWith(0, -AUTO_SCROLL_STEP);
    expect(windowScroll).toHaveBeenLastCalledWith(0, AUTO_SCROLL_STEP);
  },
  expectAutoScroll = function expectAutoScroll(
    card: LockedHTMLElement,
    scrollBy: unknown,
    windowScroll: unknown,
  ): void {
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [node(1), node(FOURTH_NODE_ID)] }),
    );
    expectCardAutoScroll(result, card, scrollBy);
    expectWindowFallbackScroll(result, windowScroll);
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
      if (originalScrollHeight) {
        Object.defineProperty(
          document.documentElement,
          "scrollHeight",
          originalScrollHeight,
        );
      } else {
        Reflect.deleteProperty(document.documentElement, "scrollHeight");
      }
      if (originalInnerHeight) {
        Object.defineProperty(globalThis, "innerHeight", originalInnerHeight);
      } else {
        Reflect.deleteProperty(globalThis, "innerHeight");
      }
    });
  };

describe("useShowcaseReorder drag lifecycle", () => {
  test("ignores drops and drawer handlers before a drag starts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onMove = vi.fn<() => void>(),
        onReorder = vi.fn<() => void>(),
        { result } = renderHook(() =>
          useShowcaseReorder({ nodes, onMove, onReorder }),
        );

      act(() => {
        result.current.handleDragOver(dragEvent(), 2);
        result.current.handleDrop(dragEvent(), 2);
        result.current.handleDrawerDragOver(dragEvent(), 2, {
          children: nodes,
          parentId: 1,
        });
        result.current.handleDrawerDrop(dragEvent(), 2, {
          children: nodes,
          parentId: 1,
        });
        result.current.handleDrawerSurfaceDragOver(dragEvent());
        result.current.handleDrawerSurfaceDrop(dragEvent());
        result.current.handleDrawerIntoDragOver(dragEvent(), 1);
        result.current.handleDrawerIntoDrop(dragEvent(), 1);
      });

      expect(onMove).not.toHaveBeenCalled();
      expect(onReorder).not.toHaveBeenCalled();
    });
  });

  test("starts a drag, cancels it with Escape twice, and reports drag state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onDragState = vi.fn<() => void>(),
        { result } = renderHook(() =>
          useShowcaseReorder({ nodes, onDragState }),
        );

      act(() => {
        result.current.handleDragStart(dragEvent(), 1);
      });

      expect(result.current.draggedId).toBe(1);
      expect(onDragState).toHaveBeenLastCalledWith(
        expect.objectContaining({ sourceId: 1 }),
      );

      act(() => {
        dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
        dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });

      expect(result.current.draggedId).toBeUndefined();
    });
  });

  test("closes an open drawer on Escape before cancelling the drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      vi.useFakeTimers();
      const { result } = renderHook(() => useShowcaseReorder({ nodes }));

      openSpringOnContainer(result, FOURTH_NODE_ID);

      expect(result.current.springId).toBe(FOURTH_NODE_ID);

      advanceAndExpectDrawer(result, FOURTH_NODE_ID);
      closeDrawerWithEscape(result);

      pressEscape();

      expect(result.current.draggedId).toBeUndefined();
    });
  });

  test("handles edge drops, non-last after drops, and no-op leaves", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onReorder = vi.fn<() => void>(),
        { result } = renderHook(() => useShowcaseReorder({ nodes, onReorder }));

      expectEdgeDropPlacement(result);
      dragLeaveToChild(result, THIRD_NODE_ID);
      dropAndExpectReorder(result, onReorder);
    });
  });

  test("springs into a container, clears on leave, and restarts on another", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      vi.useFakeTimers();
      const { result } = renderHook(() => {
        const returnValue = useShowcaseReorder({
          nodes: [node(1), node(FOURTH_NODE_ID), node(FIFTH_NODE_ID)],
        });
        return returnValue;
      });

      expectSpringClearsOnLeave(result);
      expectContainerDrawerOpens(result);
      dragLeaveChildThenSelf(result, FIFTH_NODE_ID);

      expect(result.current.springId).toBeUndefined();
      expect(result.current.drawerId).toBe(FIFTH_NODE_ID);
    });
  });
});

describe("useShowcaseReorder drawers and drops", () => {
  test("tracks drawer row targets, appends on surface, and moves into a container", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      vi.useFakeTimers();
      const onMove = vi.fn<() => void>(),
        grouping = node(FIFTH_NODE_ID, {
          children: nodes,
          node_type: "grouping",
        }),
        { result } = renderHook(() =>
          useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
        );

      armContainerDrawer(result, 2);
      expectDrawerRowDragTargets(result);

      surfaceAndIntoDragOver(result);

      expect(result.current.drawerTarget).toStrictEqual({
        childId: 5,
        parentId: 5,
        placement: "into",
      });

      dropIntoDrawer(result, FIFTH_NODE_ID);

      expect(onMove).toHaveBeenCalledWith(2, FIFTH_NODE_ID, 2);
    });
  });

  test("drops drawer rows, rejects missing rows, and appends on the drawer surface", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      vi.useFakeTimers();
      const onMove = vi.fn<() => void>(),
        grouping = node(FIFTH_NODE_ID, {
          children: nodes,
          node_type: "grouping",
        }),
        { result } = renderHook(() =>
          useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
        );

      armAndDropDrawerRow(result, DRAWER_TOP_ROW_CLIENT_Y, THIRD_NODE_ID);

      expect(onMove).toHaveBeenCalledWith(1, FIFTH_NODE_ID, 1);

      armAndDropDrawerRow(result, DRAWER_AFTER_ROW_CLIENT_Y, UNKNOWN_NODE_ID);

      expect(onMove).toHaveBeenCalledTimes(1);

      armAndDropDrawerSurface(result);

      expect(onMove).toHaveBeenLastCalledWith(1, FIFTH_NODE_ID, 2);
    });
  });

  test("drops into a container on the card middle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onMove = vi.fn<() => void>(),
        grouping = node(FIFTH_NODE_ID, {
          children: nodes,
          node_type: "grouping",
        }),
        { result } = renderHook(() =>
          useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
        );

      act(() => {
        result.current.handleDragStart(dragEvent(), 1);
      });
      act(() => {
        result.current.handleDragOver(
          dragEvent({ clientX: 50 }),
          FIFTH_NODE_ID,
          {
            container: true,
          },
        );
      });
      act(() => {
        result.current.handleDrop(dragEvent({ clientX: 50 }), FIFTH_NODE_ID, {
          children: nodes,
        });
      });

      expect(onMove).toHaveBeenCalledWith(1, FIFTH_NODE_ID, 2);
    });
  });

  test("auto-scrolls a scrollable ancestor and falls back to window scroll", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { card, scrollBy, windowScroll } = autoScrollFixture();

      expectAutoScroll(card, scrollBy, windowScroll);
    });
  });
});
