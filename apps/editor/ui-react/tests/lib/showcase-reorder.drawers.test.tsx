import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import showcaseReorderDragSupport from "./showcase-reorder.drag.support";
import showcaseReorderSupport from "./showcase-reorder.support";
import useShowcaseReorder from "../../src/lib/showcase-reorder";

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
  } = showcaseReorderDragSupport;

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
