import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useSidebarControllerDragSupport from "./use-sidebar-controller.drag.support";
import useSidebarControllerSupport from "./use-sidebar-controller.support";

const {
    expectDragScopeAndDropTargets,
    expectDropInFlightSkipped,
    expectDuplicateMoveSkipped,
    setupCollectionMoveRow,
  } = useSidebarControllerDragSupport,
  { dragEvent, key, requireResolver, setup, setupTest } =
    useSidebarControllerSupport;

describe("useSidebarController drag and reorder", () => {
  test("starts drags, ignores other scopes, and leaves drop targets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = setup();

      expectDragScopeAndDropTargets({ result });
    });
  });

  test("drops only a dragged row from the same scope", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup();

      await act(async () => {
        await result.current.dropRow("collection", 2, "before");
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();

      act(() => {
        result.current.startDrag("collection", 1, dragEvent());
      });
      await act(async () => {
        await result.current.dropRow("showcase", 2, "before");
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();
      expect(result.current.draggedRow).toBeUndefined();
    });
  });

  test("commits a drop and skips a second request while one is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const pending: { resolve?: () => void } = {},
        reorderCollections = vi.fn(async () => {
          const returnValue = new Promise<void>((resource) => {
            pending.resolve = resource;
          });
          return returnValue;
        }),
        { result } = setup({ reorderCollections });

      await expectDropInFlightSkipped({
        reorderCollections,
        resolve: () => {
          requireResolver(pending)();
        },
        result,
      });
    });
  });

  test("moveRow refuses no-op steps and ignores a second move in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { collectionItem, options, result } = setupCollectionMoveRow();

      await act(async () => {
        await result.current.moveRow(collectionItem, -1);
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();

      await expectDuplicateMoveSkipped({ collectionItem, options, result });
    });
  });

  test("shift+arrow outside the rail finds no keyboard reorder stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, nav } = setup();
      document.body.focus();

      act(() => {
        key("ArrowDown", { init: { shiftKey: true }, target: nav });
      });

      expect(result.current.cursorIndex).toBeUndefined();
    });
  });

  test("pointer down inside the rail does not cancel an active drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, nav } = setup(),
        child = document.createElement("button");
      nav.append(child);

      act(() => {
        result.current.startDrag("collection", 1, dragEvent());
      });
      act(() => {
        child.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
        );
      });

      expect(result.current.dragActive).toBe(true);

      act(() => {
        document.body.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
        );
      });

      expect(result.current.dragActive).toBe(false);
    });
  });
});
