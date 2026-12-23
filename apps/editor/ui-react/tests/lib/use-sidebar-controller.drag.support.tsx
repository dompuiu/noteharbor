import type { SidebarItem } from "../../src/lib/sidebar-model";
import { act } from "@testing-library/react";
import { expect } from "vitest";
import useSidebarControllerSupport from "./use-sidebar-controller.support";

type SidebarSetupResult = ReturnType<typeof useSidebarControllerSupport.setup>;
type SidebarHookResult = SidebarSetupResult["result"];

const { dragEvent, requirePendingValue, requireResolver, setup, sidebarItem } =
    useSidebarControllerSupport,
  expectDragScopeAndDropTargets = function expectDragScopeAndDropTargets({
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

    act(() => {
      result.current.updateDropTarget("showcase", 1, dragEvent());
    });

    expect(result.current.dropTarget).toStrictEqual({
      id: 1,
      placement: "before",
      scope: "collection",
    });

    act(() => {
      result.current.updateDropTarget("collection", 2, dragEvent());
      result.current.leaveDropTarget("collection", 1);
    });

    expect(result.current.dropTarget?.id).toBe(2);

    act(() => {
      result.current.leaveDropTarget("collection", 2);
    });

    expect(result.current.dropTarget).toBeUndefined();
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
    act(() => {
      result.current.startDrag("collection", 1, dragEvent());
    });

    const pending: { first?: Promise<void> } = {};

    act(() => {
      pending.first = result.current.dropRow("collection", 2, "after");
    });
    act(() => {
      result.current.startDrag("collection", 2, dragEvent());
    });
    await act(async () => {
      await result.current.dropRow("collection", 1, "before");
    });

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
  expectDuplicateMoveSkipped = async function expectDuplicateMoveSkipped({
    collectionItem,
    options,
    result,
  }: {
    readonly collectionItem: SidebarItem;
    readonly options: {
      readonly reorderCollections: {
        readonly mockImplementationOnce: (
          implementation: () => Promise<void>,
        ) => unknown;
      };
    };
    readonly result: SidebarHookResult;
  }): Promise<void> {
    const pending: { first?: Promise<void>; resolve?: () => void } = {};

    options.reorderCollections.mockImplementationOnce(async () => {
      const returnValue = new Promise<void>((resource) => {
        pending.resolve = resource;
      });
      return returnValue;
    });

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
