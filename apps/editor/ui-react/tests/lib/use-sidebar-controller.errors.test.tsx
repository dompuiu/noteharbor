import { describe, expect, test, vi } from "vitest";
import type { SidebarItem } from "../../src/lib/sidebar-model";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useSidebarControllerSupport from "./use-sidebar-controller.support";

interface SidebarFailingActions {
  readonly options: {
    readonly toastHost: { readonly current: { readonly show: () => void } };
  };
  readonly result: {
    readonly current: {
      readonly handleActionClick: (item: SidebarItem) => void;
      readonly moveRow: (item: SidebarItem, direction: number) => Promise<void>;
    };
  };
  readonly showItem: ReturnType<typeof sidebarItem>;
}

const { setup, setupTest, sidebarItem } = useSidebarControllerSupport,
  setupFailingActions = function setupFailingActions(): SidebarFailingActions {
    const reorderShowcases = vi.fn(() => {
        throw new Error("failed");
      }),
      { result, options } = setup({
        createShowcase: vi.fn(() => {
          throw new Error("create failed");
        }),
        reorderShowcases,
      }),
      showcases = result.current.groups.find(
        (group) => group.id === "showcases",
      ),
      showItem = sidebarItem(
        showcases?.items.find((item) => item.showcaseId === 1),
      );

    return { options, result, showItem };
  },
  expectFailedReorder = async function expectFailedReorder({
    options,
    result,
    showItem,
  }: SidebarFailingActions): Promise<void> {
    await act(async () => {
      await result.current.moveRow(showItem, 1);
    });

    expect(options.toastHost.current.show).toHaveBeenCalled();
  },
  expectFailedCreate = async function expectFailedCreate({
    options,
    result,
  }: SidebarFailingActions): Promise<void> {
    await act(async () => {
      result.current.handleActionClick({
        actionKind: "new-showcase",
        icon: "plus",
        key: "new-showcase",
        label: "New showcase",
        type: "action",
      });
      await Promise.resolve();
    });

    expect(options.toastHost.current.show).toHaveBeenCalledWith(
      "create failed",
      "danger",
    );
  };

describe("useSidebarController errors", () => {
  test("reports failed reorders and new showcase errors", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const failing = setupFailingActions();

      await expectFailedReorder(failing);
      await expectFailedCreate(failing);
    });
  });
});
