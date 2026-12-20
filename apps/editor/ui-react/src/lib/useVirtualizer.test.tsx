import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { useVirtualizer } from "./useVirtualizer";

const ROW_HEIGHT = 40,
  INITIAL_COUNT = 3,
  NEXT_COUNT = 5,
  scrollElement = function scrollElement(): HTMLDivElement {
    const element = document.createElement("div");
    Object.defineProperty(element, "offsetWidth", { value: 800 });
    Object.defineProperty(element, "offsetHeight", { value: 600 });
    element.getBoundingClientRect = () =>
      ({
        bottom: 600,
        height: 600,
        left: 0,
        right: 800,
        toJSON: () => ({}),
        top: 0,
        width: 800,
        x: 0,
        y: 0,
      }) as DOMRect;
    return element;
  };

let setupVirtualizer = function setupVirtualizer() {
    const element = scrollElement(),
      removeListener = vi.spyOn(element, "removeEventListener"),
      mounted = renderHook(
        ({ count }: { count: number }) =>
          useVirtualizer({
            count,
            estimateSize: () => ROW_HEIGHT,
            getScrollElement: () => element,
            overscan: 2,
          }),
        { initialProps: { count: INITIAL_COUNT } },
      ),
      firstHandle = mounted.result.current;

    return { firstHandle, mounted, removeListener };
  },
  expectConfiguredVirtualizer = function expectConfiguredVirtualizer(
    firstHandle: ReturnType<typeof setupVirtualizer>["firstHandle"],
  ): void {
    expect(firstHandle.options.count).toBe(INITIAL_COUNT);
    expect(firstHandle.getVirtualItems().length).toBeGreaterThan(0);
  };

describe("useVirtualizer", () => {
  test("returns a fresh handle per render, updates options, and cleans up", () => {
    expect.hasAssertions();

    const { firstHandle, mounted, removeListener } = setupVirtualizer();

    expectConfiguredVirtualizer(firstHandle);
    mounted.rerender({ count: NEXT_COUNT });

    expect(mounted.result.current).not.toBe(firstHandle);
    expect(mounted.result.current.options.count).toBe(NEXT_COUNT);

    act(() => {
      mounted.result.current.scrollToIndex(2);
    });

    expect(mounted.result.current.getTotalSize()).toBe(NEXT_COUNT * ROW_HEIGHT);

    mounted.unmount();

    expect(removeListener).toHaveBeenCalled();
  });
});
