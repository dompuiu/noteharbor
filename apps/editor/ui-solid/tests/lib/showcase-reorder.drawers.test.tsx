/* oxlint-disable eslint/sort-imports -- The showcase-reorder drawers test suite mirrors the React scenarios and shares their fixtures and assertions. */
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
    DRAWER_AFTER_ROW_CLIENT_Y,
    DRAWER_TOP_ROW_CLIENT_Y,
    FIFTH_NODE_ID,
    THIRD_NODE_ID,
    UNKNOWN_NODE_ID,
    autoScrollFixture,
    dragEvent,
    expectAutoScroll,
    node,
    nodes,
    setupTest,
  } = showcaseReorderSupport,
  {
    armAndDropDrawerRow,
    armAndDropDrawerSurface,
    armContainerDrawer,
    dropIntoDrawer,
    expectDrawerRowDragTargets,
    surfaceAndIntoDragOver,
  } = showcaseReorderDragSupport,
  setupDrawerHook = function setupDrawerHook(
    onMove: () => void,
  ): ReorderResult {
    vi.useFakeTimers();
    const grouping = node(FIFTH_NODE_ID, {
        children: nodes,
        node_type: "grouping",
      }),
      { result } = renderHook(() =>
        useShowcaseReorder({ nodes: [grouping, ...nodes], onMove }),
      );
    return result;
  },
  runDrawerTargets = function runDrawerTargets(): void {
    const onMove = vi.fn<() => void>(),
      result = setupDrawerHook(onMove);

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
  },
  runDrawerRows = function runDrawerRows(): void {
    const onMove = vi.fn<() => void>(),
      result = setupDrawerHook(onMove);

    armAndDropDrawerRow(result, DRAWER_TOP_ROW_CLIENT_Y, THIRD_NODE_ID);

    expect(onMove).toHaveBeenCalledWith(1, FIFTH_NODE_ID, 1);

    armAndDropDrawerRow(result, DRAWER_AFTER_ROW_CLIENT_Y, UNKNOWN_NODE_ID);

    expect(onMove).toHaveBeenCalledTimes(1);

    armAndDropDrawerSurface(result);

    expect(onMove).toHaveBeenLastCalledWith(1, FIFTH_NODE_ID, 2);
  },
  runContainerMiddle = function runContainerMiddle(): void {
    const onMove = vi.fn<() => void>(),
      result = setupDrawerHook(onMove);

    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
    act(() => {
      result.current.handleDragOver(dragEvent({ clientX: 50 }), FIFTH_NODE_ID, {
        container: true,
      });
    });
    act(() => {
      result.current.handleDrop(dragEvent({ clientX: 50 }), FIFTH_NODE_ID, {
        children: nodes,
      });
    });

    expect(onMove).toHaveBeenCalledWith(1, FIFTH_NODE_ID, 2);
  };

describe("useShowcaseReorder drawers and drops", () => {
  test("tracks drawer row targets, appends on surface, and moves into a container", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDrawerTargets);
  });
});

describe("useShowcaseReorder drawers and drops part 2", () => {
  test("drops drawer rows, rejects missing rows, and appends on the drawer surface", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDrawerRows);
  });
});

describe("useShowcaseReorder drawers and drops part 3", () => {
  test("drops into a container on the card middle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runContainerMiddle);
  });
});

describe("useShowcaseReorder drawers and drops part 4", () => {
  test("auto-scrolls a scrollable ancestor and falls back to window scroll", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { card, scrollBy, windowScroll } = autoScrollFixture();

      expectAutoScroll(card, scrollBy, windowScroll);
    });
  });
});
