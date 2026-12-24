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
    useSidebarControllerSupport,
  verifyStartsDragsIgnoresOtherScopesAnd =
    function verifyStartsDragsIgnoresOtherScopesAnd(): void {
      const { result } = setup();

      expectDragScopeAndDropTargets({ result });
    },
  verifyDropsOnlyADraggedRowFrom =
    async function verifyDropsOnlyADraggedRowFrom(): Promise<void> {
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
    },
  verifyCommitsADropAndSkipsA =
    async function verifyCommitsADropAndSkipsA(): Promise<void> {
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
    },
  verifyMoveRowRefusesNoOpStepsAnd =
    async function verifyMoveRowRefusesNoOpStepsAnd(): Promise<void> {
      const { collectionItem, options, result } = setupCollectionMoveRow();

      await act(async () => {
        await result.current.moveRow(collectionItem, -1);
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();

      await expectDuplicateMoveSkipped({ collectionItem, options, result });
    },
  verifyShiftArrowOutsideTheRailFinds =
    function verifyShiftArrowOutsideTheRailFinds(): void {
      const { result, nav } = setup();
      document.body.focus();

      act(() => {
        key("ArrowDown", { init: { shiftKey: true }, target: nav });
      });

      expect(result.current.cursorIndex).toBeUndefined();
    },
  dispatchPointerDown = function dispatchPointerDown(
    target: LockedEventTarget,
  ): void {
    act(() => {
      target.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
      );
    });
  },
  verifyPointerDownInsideTheRailDoes =
    function verifyPointerDownInsideTheRailDoes(): void {
      const { result, nav } = setup(),
        child = document.createElement("button");
      nav.append(child);

      act(() => {
        result.current.startDrag("collection", 1, dragEvent());
      });
      dispatchPointerDown(child);

      expect(result.current.dragActive).toBe(true);

      dispatchPointerDown(document.body);

      expect(result.current.dragActive).toBe(false);
    };

describe("useSidebarController drag and reorder 1", () => {
  test("starts drags, ignores other scopes, and leaves drop targets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyStartsDragsIgnoresOtherScopesAnd);
  });

  test("drops only a dragged row from the same scope", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyDropsOnlyADraggedRowFrom);
  });

  test("commits a drop and skips a second request while one is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyCommitsADropAndSkipsA);
  });
});

describe("useSidebarController drag and reorder 2", () => {
  test("moveRow refuses no-op steps and ignores a second move in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyMoveRowRefusesNoOpStepsAnd);
  });

  test("shift+arrow outside the rail finds no keyboard reorder stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyShiftArrowOutsideTheRailFinds);
  });

  test("pointer down inside the rail does not cancel an active drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, verifyPointerDownInsideTheRailDoes);
  });
});
