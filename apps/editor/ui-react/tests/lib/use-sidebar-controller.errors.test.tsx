import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useSidebarControllerSupport from "./use-sidebar-controller.support";

const { setup, setupTest, sidebarItem } = useSidebarControllerSupport;

describe("useSidebarController errors", () => {
  test("reports failed reorders and new showcase errors", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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

      await act(async () => {
        await result.current.moveRow(showItem, 1);
      });

      expect(options.toastHost.current.show).toHaveBeenCalled();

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
    });
  });
});
