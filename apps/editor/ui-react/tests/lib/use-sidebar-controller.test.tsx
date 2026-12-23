import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useSidebarControllerSupport from "./use-sidebar-controller.support";

type SidebarHookResult = ReturnType<
  typeof useSidebarControllerSupport.setup
>["result"];

const { OUT_OF_RANGE_CURSOR_INDEX, key, requireStopIndex, setup, setupTest } =
    useSidebarControllerSupport,
  setupWithFocusedPageButton = function setupWithFocusedPageButton(): {
    nav: HTMLElement;
    pageButton: HTMLButtonElement;
    result: SidebarHookResult;
  } {
    const pageButton = document.createElement("button");

    document.body.append(pageButton);
    pageButton.focus();

    {
      const { result, nav } = setup({
        pageFocusRef: { current: pageButton },
      });

      return { nav, pageButton, result };
    }
  },
  expectCursorOpenAndRestored = function expectCursorOpenAndRestored({
    nav,
    pageButton,
    result,
  }: {
    readonly nav: LockedHTMLElement;
    readonly pageButton: LockedHTMLButtonElement;
    readonly result: SidebarHookResult;
  }): void {
    act(() => {
      key("b");
    });

    expect(result.current.cursorIndex).not.toBeNull();

    act(() => {
      key("b");
    });

    expect(result.current.cursorIndex).not.toBeNull();

    act(() => {
      key("Escape", { target: nav });
    });

    expect(result.current.cursorIndex).toBeUndefined();
    expect(pageButton).toHaveFocus();

    act(() => {
      result.current.handleLinkClick("/catalog/collections/1/view");
    });
  };

describe("useSidebarController cursor", () => {
  test("opens once, navigates stops, and leaves with focus restoration", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { nav, pageButton, result } = setupWithFocusedPageButton();

      expectCursorOpenAndRestored({ nav, pageButton, result });
    });
  });

  test("clamps a cursor left past the last stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, options, rerender } = setup();

      act(() => {
        result.current.setCursorIndex(OUT_OF_RANGE_CURSOR_INDEX);
      });
      options.collections = [options.collections[0]];
      act(() => {
        rerender();
      });

      expect(result.current.cursorIndex).toBe(
        result.current.stopIndexByKey.size - 1,
      );
    });
  });

  test("activates an action stop and runs a new collection action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, nav, options } = setup(),
        actionIndex = requireStopIndex(
          result.current.stopIndexByKey.get("new-collection"),
        );

      act(() => {
        result.current.setCursorIndex(actionIndex);
      });
      act(() => {
        key("Enter", { target: nav });
      });

      expect(options.beginPendingCollection).toHaveBeenCalled();
    });
  });

  test("enter without an open cursor is ignored", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, nav } = setup();

      act(() => {
        key("Enter", { target: nav });
      });

      expect(result.current.cursorIndex).toBeUndefined();
    });
  });

  test("leaves and blurs when no page focus target exists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = setup(),
        blur = vi.spyOn(document.body, "blur").mockImplementation(() => {});

      act(() => {
        result.current.handleLinkClick("/elsewhere");
      });

      expect(blur).toHaveBeenCalled();
    });
  });
});
