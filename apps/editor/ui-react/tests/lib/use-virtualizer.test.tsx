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

interface VirtualizerMounted {
  readonly rerender: (properties: { readonly count: number }) => void;
  readonly result: { readonly current: VirtualizerHandle };
  readonly unmount: () => void;
}

const ROW_HEIGHT = 40,
  INITIAL_COUNT = 3,
  NEXT_COUNT = 5,
  boundingRect = function boundingRect(): DOMRect {
    return {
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
  },
  scrollElement = function scrollElement(): HTMLDivElement {
    const element = document.createElement("div");
    Object.defineProperties(element, {
      offsetHeight: { value: 600 },
      offsetWidth: { value: 800 },
    });
    element.getBoundingClientRect = boundingRect;
    return element;
  },
  useTestVirtualizer = function useTestVirtualizer(
    getElement: () => HTMLDivElement,
    { count }: { readonly count: number },
  ): VirtualizerHandle {
    return useVirtualizer({
      count,
      estimateSize: () => ROW_HEIGHT,
      getScrollElement: getElement,
      overscan: 2,
    });
  },
  setupVirtualizer = function setupVirtualizer(): {
    firstHandle: VirtualizerHandle;
    mounted: RenderHookResult<VirtualizerHandle, { readonly count: number }>;
    removeListener: unknown;
  } {
    const element = scrollElement(),
      removeListener = vi.spyOn(element, "removeEventListener"),
      mounted = renderHook(
        (properties: { readonly count: number }): VirtualizerHandle =>
          useTestVirtualizer(() => element, properties),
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
  },
  verifyVirtualizerUpdate = function verifyVirtualizerUpdate(
    firstHandle: VirtualizerHandle,
    mounted: VirtualizerMounted,
  ): void {
    mounted.rerender({ count: NEXT_COUNT });

    expect(mounted.result.current).not.toBe(firstHandle);
    expect(mounted.result.current.options.count).toBe(NEXT_COUNT);

    act(() => {
      mounted.result.current.scrollToIndex(2);
    });

    expect(mounted.result.current.getTotalSize()).toBe(NEXT_COUNT * ROW_HEIGHT);
  };

describe("useVirtualizer", () => {
  test("returns a fresh handle per render, updates options, and cleans up", () => {
    expect.hasAssertions();

    const { firstHandle, mounted, removeListener } = setupVirtualizer();

    expectConfiguredVirtualizer(firstHandle);
    verifyVirtualizerUpdate(firstHandle, mounted);

    mounted.unmount();

    expect(removeListener).toHaveBeenCalled();
  });
});
