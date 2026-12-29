/* oxlint-disable eslint/sort-imports -- The showcase-reorder test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "../support/solid-act";
import { renderHook } from "../support/solid-testing-library";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import showcaseReorderDragSupport from "./showcase-reorder.drag.support";
import showcaseReorderSupport from "./showcase-reorder.support";
import useShowcaseReorder from "../../src/lib/showcase-reorder";

type ReorderResult = Readonly<{
  readonly current: Readonly<ReturnType<typeof useShowcaseReorder>>;
}>;

const {
    FIFTH_NODE_ID,
    FOURTH_NODE_ID,
    THIRD_NODE_ID,
    dragEvent,
    node,
    nodes,
    pressEscape,
    setupTest,
  } = showcaseReorderSupport,
  {
    advanceAndExpectDrawer,
    closeDrawerWithEscape,
    dragLeaveChildThenSelf,
    dragLeaveToChild,
    dropAndExpectReorder,
    expectContainerDrawerOpens,
    expectEdgeDropPlacement,
    expectSpringClearsOnLeave,
    openSpringOnContainer,
  } = showcaseReorderDragSupport,
  runIgnoredHandlers = function runIgnoredHandlers(
    result: ReorderResult,
  ): void {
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
  },
  pressEnterThenEscape = function pressEnterThenEscape(): void {
    act(() => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
  },
  runIgnoredHandlersTest = function runIgnoredHandlersTest(): void {
    const onMove = vi.fn<() => void>(),
      onReorder = vi.fn<() => void>(),
      { result } = renderHook(() =>
        useShowcaseReorder({ nodes, onMove, onReorder }),
      );

    runIgnoredHandlers(result);

    expect(onMove).not.toHaveBeenCalled();
    expect(onReorder).not.toHaveBeenCalled();
  },
  runDragCancel = function runDragCancel(): void {
    const onDragState = vi.fn<() => void>(),
      { result } = renderHook(() => useShowcaseReorder({ nodes, onDragState }));

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });

    expect(result.current.draggedId).toBe(1);
    expect(onDragState).toHaveBeenLastCalledWith(
      expect.objectContaining({ sourceId: 1 }),
    );

    pressEnterThenEscape();

    expect(result.current.draggedId).toBeUndefined();
  },
  runDrawerEscape = function runDrawerEscape(): void {
    vi.useFakeTimers();
    const { result } = renderHook(() => useShowcaseReorder({ nodes }));

    openSpringOnContainer(result, FOURTH_NODE_ID);

    expect(result.current.springId).toBe(FOURTH_NODE_ID);

    advanceAndExpectDrawer(result, FOURTH_NODE_ID);
    closeDrawerWithEscape(result);

    pressEscape();

    expect(result.current.draggedId).toBeUndefined();
  },
  runSpringCycle = function runSpringCycle(): void {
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
  };

describe("useShowcaseReorder drag lifecycle", () => {
  test("ignores drops and drawer handlers before a drag starts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runIgnoredHandlersTest);
  });
});

describe("useShowcaseReorder drag lifecycle part 2", () => {
  test("starts a drag, cancels it with Escape twice, and reports drag state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDragCancel);
  });
});

describe("useShowcaseReorder drag lifecycle part 3", () => {
  test("closes an open drawer on Escape before cancelling the drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDrawerEscape);
  });
});

describe("useShowcaseReorder drag lifecycle part 4", () => {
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
});

describe("useShowcaseReorder drag lifecycle part 5", () => {
  test("springs into a container, clears on leave, and restarts on another", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSpringCycle);
  });
});
