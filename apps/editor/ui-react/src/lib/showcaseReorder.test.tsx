import type { DragEvent } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { makeShowcaseNode } from "../test/fixtures";
import { useShowcaseReorder } from "./showcaseReorder";
import type { ShowcaseNode } from "../types/domain";

function rect({
  left = 0,
  top = 0,
  width = 100,
  height = 100,
}: {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
} = {}) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

function dragEvent({
  clientX = 0,
  clientY = 0,
  currentTarget = document.createElement("div"),
  relatedTarget = null,
}: {
  clientX?: number;
  clientY?: number;
  currentTarget?: HTMLElement;
  relatedTarget?: EventTarget | null;
} = {}) {
  const element = currentTarget;
  element.getBoundingClientRect = () => rect();
  return {
    clientX,
    clientY,
    currentTarget: element,
    relatedTarget,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    dataTransfer: {
      effectAllowed: "",
      dropEffect: "",
      setData: vi.fn(),
    },
  } as unknown as DragEvent<HTMLElement>;
}

function node(id: number, overrides: Partial<ShowcaseNode> = {}) {
  return makeShowcaseNode({ id, node_type: "note", note_id: id, ...overrides });
}

const nodes = [node(1), node(2), node(3)];

const originalScrollHeight = Object.getOwnPropertyDescriptor(
  document.documentElement,
  "scrollHeight",
);
const originalInnerHeight = Object.getOwnPropertyDescriptor(
  window,
  "innerHeight",
);

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

afterEach(() => {
  document.body.innerHTML = "";
  if (originalScrollHeight) {
    Object.defineProperty(
      document.documentElement,
      "scrollHeight",
      originalScrollHeight,
    );
  } else {
    delete (document.documentElement as unknown as { scrollHeight?: number })
      .scrollHeight;
  }
  if (originalInnerHeight) {
    Object.defineProperty(window, "innerHeight", originalInnerHeight);
  } else {
    delete (window as unknown as { innerHeight?: number }).innerHeight;
  }
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useShowcaseReorder drag lifecycle", () => {
  test("ignores drops and drawer handlers before a drag starts", async () => {
    const onMove = vi.fn();
    const onReorder = vi.fn();
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes, onMove, onReorder }),
    );

    act(() => {
      result.current.handleDragOver(dragEvent(), 2);
      void result.current.handleDrop(dragEvent(), 2);
      result.current.handleDrawerDragOver(dragEvent(), 2, {
        parentId: 1,
        children: nodes,
      });
      result.current.handleDrawerDrop(dragEvent(), 2, {
        parentId: 1,
        children: nodes,
      });
      result.current.handleDrawerSurfaceDragOver(dragEvent());
      result.current.handleDrawerSurfaceDrop(dragEvent());
      result.current.handleDrawerIntoDragOver(dragEvent(), 1);
      result.current.handleDrawerIntoDrop(dragEvent(), 1);
    });

    expect(onMove).not.toHaveBeenCalled();
    expect(onReorder).not.toHaveBeenCalled();
  });

  test("starts a drag, cancels it with Escape twice, and reports drag state", () => {
    const onDragState = vi.fn();
    const { result } = renderHook(() =>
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
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.draggedId).toBeNull();
  });

  test("closes an open drawer on Escape before cancelling the drag", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useShowcaseReorder({ nodes }));

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 4, {
        container: true,
      });
    });
    expect(result.current.springId).toBe(4);

    advance(450);
    expect(result.current.drawerId).toBe(4);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.drawerId).toBeNull();
    expect(result.current.draggedId).toBe(1);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.draggedId).toBeNull();
  });

  test("handles edge drops, non-last after drops, and no-op leaves", () => {
    const onReorder = vi.fn();
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes, onReorder }),
    );

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 120 }), 2);
    });
    expect(result.current.dropTarget).toBeNull();

    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 80 }), 3);
    });
    expect(result.current.dropTarget).toEqual({
      nodeId: 3,
      placement: "after",
    });

    const cell = document.createElement("div");
    const child = document.createElement("span");
    cell.appendChild(child);
    act(() => {
      result.current.handleDragLeave(
        dragEvent({ currentTarget: cell, relatedTarget: child }),
        3,
      );
    });

    act(() => {
      void result.current.handleDrop(dragEvent({ clientX: 80 }), 3);
    });
    expect(onReorder).toHaveBeenCalledWith([2, 3, 1]);
  });

  test("springs into a container, clears on leave, and restarts on another", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [node(1), node(4), node(5)] }),
    );

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 4, {
        container: true,
      });
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 5, {
        container: true,
      });
    });
    expect(result.current.springId).toBe(5);

    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 10 }), 5, {
        container: true,
      });
    });
    expect(result.current.springId).toBeNull();

    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 5, {
        container: true,
      });
    });
    act(() => {
      result.current.handleDragLeave(dragEvent(), 5);
    });
    expect(result.current.springId).toBeNull();

    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 5, {
        container: true,
      });
    });
    advance(450);
    expect(result.current.drawerId).toBe(5);

    const cell = document.createElement("div");
    const child = document.createElement("span");
    cell.appendChild(child);
    act(() => {
      result.current.handleDragLeave(
        dragEvent({ currentTarget: cell, relatedTarget: child }),
        5,
      );
      result.current.handleDragLeave(dragEvent({ currentTarget: cell }), 5);
    });
    expect(result.current.springId).toBeNull();
    expect(result.current.drawerId).toBe(5);
  });
});

describe("useShowcaseReorder drawers and drops", () => {
  test("tracks drawer row targets, appends on surface, and moves into a container", () => {
    vi.useFakeTimers();
    const onMove = vi.fn();
    const grouping = node(5, { node_type: "grouping", children: nodes });
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
    );

    act(() => {
      result.current.handleDragStart(dragEvent(), 2);
    });
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 5, {
        container: true,
      });
    });
    advance(450);

    act(() => {
      result.current.handleDrawerDragOver(dragEvent({ clientY: 80 }), 3, {
        parentId: 5,
        children: nodes,
      });
    });
    expect(result.current.drawerTarget).toEqual({
      childId: 3,
      parentId: 5,
      placement: "after",
    });

    act(() => {
      result.current.handleDrawerDragOver(dragEvent({ clientY: 80 }), 3, {
        parentId: 5,
        children: nodes,
      });
      result.current.handleDrawerDragOver(dragEvent(), 99, {
        parentId: 5,
        children: nodes,
      });
    });
    expect(result.current.drawerTarget?.childId).toBe(3);

    act(() => {
      result.current.handleDrawerSurfaceDragOver(dragEvent());
      result.current.handleDrawerSurfaceDragOver(dragEvent());
      result.current.handleDrawerIntoDragOver(dragEvent(), 5);
      result.current.handleDrawerIntoDragOver(dragEvent(), 5);
    });
    expect(result.current.drawerTarget).toEqual({
      childId: 5,
      parentId: 5,
      placement: "into",
    });

    act(() => {
      result.current.handleDrawerIntoDrop(dragEvent(), 5, {
        children: nodes,
      });
    });
    expect(onMove).toHaveBeenCalledWith(2, 5, 2);
  });

  test("drops drawer rows, rejects missing rows, and appends on the drawer surface", () => {
    vi.useFakeTimers();
    const onMove = vi.fn();
    const grouping = node(5, { node_type: "grouping", children: nodes });
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
    );

    const arm = () => {
      act(() => {
        result.current.handleDragStart(dragEvent(), 1);
      });
      act(() => {
        result.current.handleDragOver(dragEvent({ clientX: 50 }), 5, {
          container: true,
        });
      });
      advance(450);
    };

    arm();
    act(() => {
      result.current.handleDrawerDrop(dragEvent({ clientY: 10 }), 3, {
        parentId: 5,
        children: nodes,
      });
    });
    expect(onMove).toHaveBeenCalledWith(1, 5, 1);

    arm();
    act(() => {
      result.current.handleDrawerDrop(dragEvent({ clientY: 80 }), 99, {
        parentId: 5,
        children: nodes,
      });
    });
    expect(onMove).toHaveBeenCalledTimes(1);

    arm();
    act(() => {
      result.current.handleDrawerSurfaceDrop(dragEvent(), {
        children: nodes,
      });
    });
    expect(onMove).toHaveBeenLastCalledWith(1, 5, 2);
  });

  test("drops into a container on the card middle", () => {
    const onMove = vi.fn();
    const grouping = node(5, { node_type: "grouping", children: nodes });
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
    );

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), 5, {
        container: true,
      });
    });
    act(() => {
      void result.current.handleDrop(dragEvent({ clientX: 50 }), 5, {
        children: nodes,
      });
    });

    expect(onMove).toHaveBeenCalledWith(1, 5, 2);
  });

  test("auto-scrolls a scrollable ancestor and falls back to window scroll", () => {
    const scrollBy = vi.fn();
    const scroller = document.createElement("div");
    Object.defineProperty(scroller, "scrollHeight", {
      configurable: true,
      value: 500,
    });
    Object.defineProperty(scroller, "clientHeight", {
      configurable: true,
      value: 100,
    });
    scroller.style.overflowY = "auto";
    scroller.scrollBy = scrollBy;
    scroller.getBoundingClientRect = () => rect({ top: 0, height: 100 });
    const card = document.createElement("div");
    scroller.appendChild(card);
    document.body.appendChild(scroller);

    const windowScroll = vi.fn();
    vi.stubGlobal("scrollBy", windowScroll);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      5000,
    );
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(500);

    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [node(1), node(4)] }),
    );

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientY: 10, currentTarget: card }),
        4,
      );
    });
    expect(scrollBy).toHaveBeenCalledWith(0, -18);

    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientY: 90, currentTarget: card }),
        4,
      );
    });
    expect(scrollBy).toHaveBeenLastCalledWith(0, 18);

    const plain = document.createElement("div");
    document.body.appendChild(plain);
    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientY: 10, currentTarget: plain }),
        4,
      );
      result.current.handleDragOver(
        dragEvent({ clientY: 450, currentTarget: plain }),
        4,
      );
    });
    expect(windowScroll).toHaveBeenCalledWith(0, -18);
    expect(windowScroll).toHaveBeenLastCalledWith(0, 18);
  });
});
