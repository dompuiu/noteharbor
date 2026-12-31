/* oxlint-disable eslint/complexity, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, vitest/max-expects, vitest/padding-around-all -- Coverage scenarios stub animation frames and the resize observer. */
import { describe, expect, test, vi } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import FakeResizeObserver from "../support/fake-resize-observer";
import showcaseGridWindowDomModule from "../../src/lib/showcase-grid-window-dom";

const { attachGridWindowListeners } = showcaseGridWindowDomModule,
  createFrameRecorder = function createFrameRecorder(): {
    readonly cancelAnimationFrame: ReturnType<
      typeof vi.fn<(handle: number) => void>
    >;
    readonly frames: Map<number, FrameRequestCallback>;
    readonly requestAnimationFrame: ReturnType<
      typeof vi.fn<(callback: FrameRequestCallback) => number>
    >;
  } {
    let nextHandle = 1;
    const frames = new Map<number, FrameRequestCallback>(),
      requestAnimationFrame = vi.fn(
        (callback: FrameRequestCallback): number => {
          const handle = nextHandle;
          nextHandle += 1;
          frames.set(handle, callback);
          return handle;
        },
      ),
      cancelAnimationFrame = vi.fn((handle: number): void => {
        frames.delete(handle);
      });
    vi.stubGlobal("requestAnimationFrame", requestAnimationFrame);
    vi.stubGlobal("cancelAnimationFrame", cancelAnimationFrame);
    return { cancelAnimationFrame, frames, requestAnimationFrame };
  },
  runAllFrames = function runAllFrames(
    frames: Map<number, FrameRequestCallback>,
  ): void {
    for (const [handle, callback] of frames) {
      frames.delete(handle);
      callback(0);
    }
  },
  makeResizeEntry = function makeResizeEntry(
    target: Element,
    width: number,
    height: number,
  ): {
    readonly contentRect: {
      readonly height: number;
      readonly width: number;
    };
    readonly target: Element;
  } {
    return { contentRect: { height, width }, target };
  },
  expectScrollerListeners = function expectScrollerListeners(): void {
    const frames = createFrameRecorder(),
      onResize = vi.fn<() => void>(),
      onScroll = vi.fn<() => void>(),
      grid = document.createElement("div"),
      scroller = document.createElement("div");
    FakeResizeObserver.instances.length = 0;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    document.body.append(grid, scroller);
    const detach = attachGridWindowListeners({
      grid: domTypeGuards.requireHTMLElement(grid),
      onResize,
      onScroll,
      scroller: domTypeGuards.requireHTMLElement(scroller),
    });
    expect(FakeResizeObserver.instances).toHaveLength(1);
    const [created] = FakeResizeObserver.instances;
    expect(created.observed).toStrictEqual([grid, scroller]);

    scroller.dispatchEvent(new Event("scroll"));
    expect(frames.requestAnimationFrame).toHaveBeenCalledTimes(1);
    scroller.dispatchEvent(new Event("scroll"));
    expect(frames.requestAnimationFrame).toHaveBeenCalledTimes(1);
    runAllFrames(frames.frames);
    expect(onScroll).toHaveBeenCalledTimes(1);

    scroller.dispatchEvent(new Event("scroll"));
    dispatchEvent(new Event("resize"));
    expect(frames.frames.size).toBe(2);

    detach();
    expect(frames.cancelAnimationFrame).toHaveBeenCalledTimes(2);
    expect(frames.frames.size).toBe(0);
    expect(created.disconnected).toBe(true);

    const scrollCalls = onScroll.mock.calls.length,
      resizeCalls = onResize.mock.calls.length;
    scroller.dispatchEvent(new Event("scroll"));
    dispatchEvent(new Event("resize"));
    expect(frames.frames.size).toBe(0);
    expect(onScroll).toHaveBeenCalledTimes(scrollCalls);
    expect(onResize).toHaveBeenCalledTimes(resizeCalls);

    grid.remove();
    scroller.remove();
  },
  expectWindowListeners = function expectWindowListeners(): void {
    const frames = createFrameRecorder(),
      onResize = vi.fn<() => void>(),
      onScroll = vi.fn<() => void>(),
      grid = document.createElement("div");
    FakeResizeObserver.instances.length = 0;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    document.body.append(grid);

    const detach = attachGridWindowListeners({
      grid: domTypeGuards.requireHTMLElement(grid),
      onResize,
      onScroll,
      scroller: undefined,
    });
    const [created] = FakeResizeObserver.instances;
    expect(created.observed).toStrictEqual([grid]);

    dispatchEvent(new Event("scroll"));
    expect(frames.frames.size).toBe(1);
    runAllFrames(frames.frames);
    expect(onScroll).toHaveBeenCalledTimes(1);

    detach();
    expect(created.disconnected).toBe(true);
    grid.remove();
  };

describe("showcase grid window DOM listeners coverage", () => {
  test("attaches scroller listeners and cancels pending frames on cleanup", () => {
    expect.hasAssertions();

    expectScrollerListeners();
  });

  test("falls back to window scroll events when no scroller exists", () => {
    expect.hasAssertions();

    expectWindowListeners();
  });

  test("refreshes only when grid width or scroller size changes", () => {
    expect.hasAssertions();

    const frames = createFrameRecorder(),
      onResize = vi.fn<() => void>(),
      onScroll = vi.fn<() => void>(),
      grid = document.createElement("div"),
      scroller = document.createElement("div");
    FakeResizeObserver.instances.length = 0;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    document.body.append(grid, scroller);
    const detach = attachGridWindowListeners({
        grid: domTypeGuards.requireHTMLElement(grid),
        onResize,
        onScroll,
        scroller: domTypeGuards.requireHTMLElement(scroller),
      }),
      [created] = FakeResizeObserver.instances;
    created.notifyEntries([
      makeResizeEntry(grid, 800, 100),
      makeResizeEntry(scroller, 800, 600),
    ]);
    expect(onResize).not.toHaveBeenCalled();
    created.notifyEntries([makeResizeEntry(grid, 800, 180)]);
    expect(frames.frames.size).toBe(0);
    created.notifyEntries([makeResizeEntry(grid, 820, 180)]);
    expect(frames.frames.size).toBe(1);
    runAllFrames(frames.frames);
    expect(onResize).toHaveBeenCalledTimes(1);
    created.notifyEntries([makeResizeEntry(scroller, 800, 600)]);
    expect(frames.frames.size).toBe(0);
    created.notifyEntries([makeResizeEntry(scroller, 800, 640)]);
    runAllFrames(frames.frames);
    expect(onResize).toHaveBeenCalledTimes(2);
    created.notifyEntries([makeResizeEntry(scroller, 840, 640)]);
    runAllFrames(frames.frames);
    expect(onResize).toHaveBeenCalledTimes(3);
    created.notify();
    expect(frames.frames.size).toBe(1);
    runAllFrames(frames.frames);
    expect(onResize).toHaveBeenCalledTimes(4);
    detach();
    expect(frames.frames.size).toBe(0);
    grid.remove();
    scroller.remove();
  });
});
