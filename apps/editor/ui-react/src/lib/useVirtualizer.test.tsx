import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { useVirtualizer } from "./useVirtualizer";

function scrollElement(): HTMLDivElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "offsetWidth", { value: 800 });
  Object.defineProperty(element, "offsetHeight", { value: 600 });
  element.getBoundingClientRect = () =>
    ({
      bottom: 600,
      height: 600,
      left: 0,
      right: 800,
      top: 0,
      width: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return element;
}

describe("useVirtualizer", () => {
  test("returns a fresh handle per render, updates options, and cleans up", () => {
    const element = scrollElement();
    const removeListener = vi.spyOn(element, "removeEventListener");
    const mounted = renderHook(
      ({ count }: { count: number }) =>
        useVirtualizer({
          count,
          estimateSize: () => 40,
          getScrollElement: () => element,
          overscan: 2,
        }),
      { initialProps: { count: 3 } },
    );

    const firstHandle = mounted.result.current;
    expect(firstHandle.options.count).toBe(3);
    expect(firstHandle.getVirtualItems().length).toBeGreaterThan(0);

    mounted.rerender({ count: 5 });
    expect(mounted.result.current).not.toBe(firstHandle);
    expect(mounted.result.current.options.count).toBe(5);

    act(() => {
      mounted.result.current.scrollToIndex(2);
    });
    expect(mounted.result.current.getTotalSize()).toBe(200);

    mounted.unmount();
    expect(removeListener).toHaveBeenCalled();
  });
});
