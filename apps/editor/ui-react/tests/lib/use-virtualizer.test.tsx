import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import { type RenderHookResult, act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useVirtualizer from "../../src/lib/use-virtualizer";

interface VirtualizerHandle {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItem[];
  readonly options: Readonly<
    Pick<
      ReactVirtualizerOptions<HTMLDivElement, Element>,
      "count" | "estimateSize" | "getScrollElement"
    >
  >;
  readonly scrollToIndex: (
    index: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
}

const ROW_HEIGHT = 40,
  INITIAL_COUNT = 3,
  NEXT_COUNT = 5,
  scrollElement = function scrollElement(): HTMLDivElement {
    const element = document.createElement("div");
    Object.defineProperties(element, {
      offsetHeight: { value: 600 },
      offsetWidth: { value: 800 },
    });
    element.getBoundingClientRect = (): {
      bottom: number;
      height: number;
      left: number;
      right: number;
      toJSON: () => Record<string, never>;
      top: number;
      width: number;
      x: number;
      y: number;
    } => {
      const returnValue = {
        bottom: 600,
        height: 600,
        left: 0,
        right: 800,
        toJSON: (): Record<string, never> => ({}),
        top: 0,
        width: 800,
        x: 0,
        y: 0,
      };
      return returnValue;
    };
    return element;
  },
  setupVirtualizer = function setupVirtualizer(): {
    firstHandle: VirtualizerHandle;
    mounted: RenderHookResult<VirtualizerHandle, { readonly count: number }>;
    removeListener: unknown;
  } {
    const element = scrollElement(),
      removeListener = vi.spyOn(element, "removeEventListener"),
      mounted = renderHook(
        ({ count }: { readonly count: number }) => {
          const returnValue = useVirtualizer({
            count,
            estimateSize: () => ROW_HEIGHT,
            getScrollElement: () => element,
            overscan: 2,
          });
          return returnValue;
        },
        { initialProps: { count: INITIAL_COUNT } },
      ),
      firstHandle = mounted.result.current;

    return { firstHandle, mounted, removeListener };
  },
  expectConfiguredVirtualizer = function expectConfiguredVirtualizer(
    firstHandle: VirtualizerHandle,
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
