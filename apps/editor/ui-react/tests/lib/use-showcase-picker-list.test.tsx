import { type Mock, describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import showcasePickerListSupport from "./use-showcase-picker-list.support";

const virtual = {
    scrollToIndex: vi.fn(),
    scrollToOffset: vi.fn(),
  },
  {
    SCROLLBAR_GUTTER_WIDTH,
    SCROLL_OFFSET_ABOVE_VIEWPORT,
    SCROLL_OFFSET_BELOW_VIEWPORT,
    createThumb,
    expectRegisteredThumbVisible,
    expectRowFocusAndScroll,
    hideThumbExpectingMissing,
    hideThumbKeepingPreview,
    keyEvent,
    makeRow,
    makeShell,
    rect,
    registerRowWithoutCheckbox,
    registerThumbWithoutShellExpectingMissing,
    setup,
    setupTest,
  } = showcasePickerListSupport,
  focusFirstRowAndExpectVirtualScroll =
    function focusFirstRowAndExpectVirtualScroll(
      result: ReturnType<typeof setup>["result"],
    ): void {
      act(() => {
        result.current.focusFirstRow();
      });

      expect(result.current.useVirtualList).toBe(false);
      expect(virtual.scrollToIndex).toHaveBeenCalledWith(0, {
        align: "auto",
      });
    };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: () => {
      getTotalSize: () => number;
      getVirtualItems: () => never[];
      scrollToIndex: Mock;
      scrollToOffset: Mock;
    };
  } => {
    const returnValue = {
      default: (): {
        getTotalSize: () => number;
        getVirtualItems: () => never[];
        scrollToIndex: Mock;
        scrollToOffset: Mock;
      } => {
        const returnValue = {
          getTotalSize: (): number => 0,
          getVirtualItems: (): never[] => [],
          scrollToIndex: virtual.scrollToIndex,
          scrollToOffset: virtual.scrollToOffset,
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("useShowcasePickerList measurements", () => {
  test("handles a missing scroll shell and missing row checkboxes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = setup({ list: undefined }),
        { row, checkbox } = makeRow();

      expect(result.current.scrollbarWidth).toBe(0);

      focusFirstRowAndExpectVirtualScroll(result);

      act(() => {
        result.current.registerRowElement(1, row);
      });

      expect(checkbox).toHaveFocus();

      registerRowWithoutCheckbox(result, 2);
      act(() => {
        result.current.handleListKeyDown(
          keyEvent("ArrowDown", { target: checkbox }),
        );
      });

      expect(checkbox).toHaveFocus();
    });
  });

  test("measures the scrollbar gutter on resize", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const list = makeShell();
      {
        const { result } = setup({ list });

        expect(result.current.scrollbarWidth).toBe(SCROLLBAR_GUTTER_WIDTH);

        act(() => {
          dispatchEvent(new Event("resize"));
        });

        expect(result.current.scrollbarWidth).toBe(SCROLLBAR_GUTTER_WIDTH);
      }
    });
  });

  test("focuses pending rows, scrolls above and below the viewport, and moves with keys", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const list = makeShell({ bounds: rect({ bottom: 300, top: 100 }) }),
        firstRow = makeRow(rect({ bottom: 90, top: 50 })),
        secondRow = makeRow(rect({ bottom: 400, top: 200 })),
        { result } = setup({ list });

      act(() => {
        result.current.focusFirstRow();
      });

      expect(virtual.scrollToIndex).toHaveBeenCalledWith(0, {
        align: "auto",
      });

      act(() => {
        result.current.registerRowElement(1, firstRow.row);
      });

      expectRowFocusAndScroll(firstRow, list, SCROLL_OFFSET_ABOVE_VIEWPORT);

      act(() => {
        result.current.registerRowElement(2, secondRow.row);
      });
      act(() => {
        result.current.handleListKeyDown(
          keyEvent("ArrowDown", { target: firstRow.checkbox }),
        );
      });

      expect(secondRow.checkbox).toHaveFocus();
      expect(list.scrollTop).toBe(SCROLL_OFFSET_BELOW_VIEWPORT);
    });
  });

  test("drops a thumbnail preview whose element or shell is missing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const list = makeShell(),
        { result, listRef } = setup({ list });

      act(() => {
        result.current.showThumbPreview(1);
      });

      expect(result.current.thumbPreview).toBeUndefined();

      {
        const thumb = createThumb();

        expectRegisteredThumbVisible(result, thumb);
        hideThumbKeepingPreview(result, 2);
        hideThumbExpectingMissing(result, 1);
        registerThumbWithoutShellExpectingMissing(result, listRef, thumb);
      }
    });
  });
});
