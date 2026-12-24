import type { SidebarItem } from "../../src/lib/sidebar-model";
import { act } from "@testing-library/react";
import { expect } from "vitest";
import useSidebarControllerSupport from "./use-sidebar-controller.support";

type SidebarSetupResult = ReturnType<typeof useSidebarControllerSupport.setup>;
type SidebarHookResult = SidebarSetupResult["result"];

interface DuplicateMoveContext {
  readonly collectionItem: SidebarItem;
  readonly options: {
    readonly reorderCollections: {
      readonly mockImplementationOnce: (
        implementation: () => Promise<void>,
      ) => unknown;
    };
  };
  readonly result: SidebarHookResult;
}

const { dragEvent, requirePendingValue, requireResolver, setup, sidebarItem } =
    useSidebarControllerSupport,
  expectInitialDrag = function expectInitialDrag({
    result,
  }: {
    readonly result: SidebarHookResult;
  }): void {
    act(() => {
      result.current.updateDropTarget("collection", 2, dragEvent());
      result.current.leaveDropTarget("collection", 2);
    });
    act(() => {
      result.current.startDrag("collection", 1, dragEvent());
    });

    expect(result.current.draggedRow).toStrictEqual({
      id: 1,
      scope: "collection",
    });
  },
  expectDropTargetMoved = function expectDropTargetMoved({
    result,
  }: {
    readonly result: SidebarHookResult;
  }): void {
    act(() => {
      result.current.updateDropTarget("collection", 2, dragEvent());
      result.current.leaveDropTarget("collection", 1);
    });

    expect(result.current.dropTarget?.id).toBe(2);
  },
  expectDropTargetUpdates = function expectDropTargetUpdates({
    result,
  }: {
    readonly result: SidebarHookResult;
  }): void {
    act(() => {
      result.current.updateDropTarget("showcase", 1, dragEvent());
    });

    expect(result.current.dropTarget).toStrictEqual({
      id: 1,
      placement: "before",
      scope: "collection",
    });

    expectDropTargetMoved({ result });
  },
  expectDropTargetCleared = function expectDropTargetCleared({
    result,
  }: {
    readonly result: SidebarHookResult;
  }): void {
    act(() => {
      result.current.leaveDropTarget("collection", 2);
    });

    expect(result.current.dropTarget).toBeUndefined();
  },
  expectDragScopeAndDropTargets = function expectDragScopeAndDropTargets({
    result,
  }: {
    readonly result: SidebarHookResult;
  }): void {
    expectInitialDrag({ result });
    expectDropTargetUpdates({ result });
    expectDropTargetCleared({ result });
  },
  runFirstInFlightDrop = async function runFirstInFlightDrop(
    result: SidebarHookResult,
  ): Promise<{ readonly first?: Promise<void> }> {
    const pending: { first?: Promise<void> } = {};
    act(() => {
      result.current.startDrag("collection", 1, dragEvent());
    });
    act(() => {
      pending.first = result.current.dropRow("collection", 2, "after");
    });
    act(() => {
      result.current.startDrag("collection", 2, dragEvent());
    });
    await act(async () => {
      await result.current.dropRow("collection", 1, "before");
    });
    return pending;
  },
  expectDropInFlightSkipped = async function expectDropInFlightSkipped({
    reorderCollections,
    resolve,
    result,
  }: {
    readonly reorderCollections: unknown;
    readonly resolve: () => void;
    readonly result: SidebarHookResult;
  }): Promise<void> {
    const pending = await runFirstInFlightDrop(result);

    expect(reorderCollections).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolve();
      await requirePendingValue(pending.first);
    });
  },
  setupCollectionMoveRow = function setupCollectionMoveRow(): {
    readonly collectionItem: SidebarItem;
    readonly options: ReturnType<typeof setup>["options"];
    readonly result: SidebarHookResult;
  } {
    const { result, options } = setup(),
      catalog = result.current.groups.find((group) => group.id === "catalog"),
      collectionItem = sidebarItem(
        catalog?.items.find((item) => item.collectionId === 1),
      );

    return { collectionItem, options, result };
  },
  createPendingMove = function createPendingMove({
    reorderCollections,
  }: DuplicateMoveContext["options"]): {
    first?: Promise<void>;
    resolve?: () => void;
  } {
    const pending: { first?: Promise<void>; resolve?: () => void } = {};

    reorderCollections.mockImplementationOnce(async () => {
      const returnValue = new Promise<void>((resource) => {
        pending.resolve = resource;
      });
      return returnValue;
    });
    return pending;
  },
  expectDuplicateMoveSkipped = async function expectDuplicateMoveSkipped(
    context: DuplicateMoveContext,
  ): Promise<void> {
    const { collectionItem, options, result } = context,
      pending = createPendingMove(options);

    act(() => {
      pending.first = result.current.moveRow(collectionItem, 1);
    });
    await act(async () => {
      await result.current.moveRow(collectionItem, 1);
    });

    expect(options.reorderCollections).toHaveBeenCalledTimes(1);

    await act(async () => {
      requireResolver(pending)();
      await requirePendingValue(pending.first);
    });
  },
  useSidebarControllerDragSupport = {
    expectDragScopeAndDropTargets,
    expectDropInFlightSkipped,
    expectDuplicateMoveSkipped,
    setupCollectionMoveRow,
  };

export default useSidebarControllerDragSupport;
