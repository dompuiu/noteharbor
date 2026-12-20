import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FakeResizeObserver } from "../test/fakeResizeObserver";
import type { RefObject } from "react";
import { TableScrollbar } from "./TableScrollbar";

const DEFAULT_CLIENT_HEIGHT = 400,
  DEFAULT_HEADER_HEIGHT = 40,
  DEFAULT_SCROLL_HEIGHT = 1000,
  MAX_SCROLL_TOP = 600,
  DRAG_POINTER_ID = 4,
  DEFAULT_ROW_HEIGHT = 30,
  makeScroller = function makeScroller({
    clientHeight = DEFAULT_CLIENT_HEIGHT,
    headerHeight = DEFAULT_HEADER_HEIGHT,
    scrollHeight = DEFAULT_SCROLL_HEIGHT,
  }: {
    clientHeight?: number;
    headerHeight?: number;
    scrollHeight?: number;
  } = {}) {
    const header = document.createElement("thead");
    Object.defineProperty(header, "offsetHeight", {
      configurable: true,
      value: headerHeight,
    });
    {
      const scroller = document.createElement("div");
      Object.defineProperty(scroller, "clientHeight", {
        configurable: true,
        value: clientHeight,
      });
      Object.defineProperty(scroller, "scrollHeight", {
        configurable: true,
        value: scrollHeight,
      });
      scroller.scrollTop = 0;
      {
        const querySelector = vi.fn((selector: string) => {
          if (selector === "thead") {
            return header;
          }
          return undefined;
        });
        scroller.querySelector =
          querySelector as unknown as typeof scroller.querySelector;
      }
      return { header, scroller };
    }
  },
  renderScrollbar = function renderScrollbar(
    scroller: HTMLDivElement | undefined,
    overrides: Partial<Parameters<typeof TableScrollbar>[0]> = {},
  ) {
    const scrollRef = { current: scroller } as RefObject<HTMLDivElement | null>,
      onVisibleChange = vi.fn(),
      props = {
        ariaControls: "notes-table",
        loading: false,
        onVisibleChange,
        rowCount: 20,
        rowHeight: DEFAULT_ROW_HEIGHT,
        scrollRef,
        ...overrides,
      },
      view = render(<TableScrollbar {...props} />);
    return { ...view, onVisibleChange, props, scrollRef };
  };

beforeEach(() => {
  FakeResizeObserver.instances = [];
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TableScrollbar visibility", () => {
  test("reports visibility, observes the header, and cleans up", () => {
    expect.hasAssertions();

    const { scroller, header } = makeScroller(),
      { onVisibleChange, unmount } = renderScrollbar(scroller),
      thumb = screen.getByRole("scrollbar", {
        name: "Scroll notes table vertically",
      });

    expect(thumb).toHaveAttribute("aria-valuenow", "0");
    expect(thumb).toHaveAttribute("aria-controls", "notes-table");
    expect(onVisibleChange).toHaveBeenLastCalledWith(true);
    expect(FakeResizeObserver.instances[0].observed).toEqual([
      scroller,
      header,
    ]);

    unmount();

    expect(FakeResizeObserver.instances[0].disconnected).toBe(true);
  });

  test("stays hidden with no scroller, no overflow, or a short track", () => {
    expect.hasAssertions();

    const noScroller = renderScrollbar(undefined);

    expect(noScroller.container.firstChild).toBeNull();

    {
      const short = makeScroller({ clientHeight: 60, scrollHeight: 600 }),
        first = renderScrollbar(short.scroller);

      expect(screen.queryByRole("scrollbar")).toBeNull();

      {
        const { scroller } = makeScroller(),
          second = renderScrollbar(scroller);

        expect(screen.getByRole("scrollbar")).toBeInTheDocument();

        Object.defineProperty(scroller, "clientHeight", {
          configurable: true,
          value: 60,
        });
        Object.defineProperty(scroller, "scrollHeight", {
          configurable: true,
          value: 600,
        });
        second.rerender(<TableScrollbar {...second.props} loading />);

        expect(screen.queryByRole("scrollbar")).toBeNull();
        expect(second.onVisibleChange).toHaveBeenLastCalledWith(false);
      }
      first.unmount();
    }
  });

  test("updates on scroll, resize, and observer events", () => {
    expect.hasAssertions();

    const { scroller } = makeScroller(),
      { onVisibleChange } = renderScrollbar(scroller),
      thumb = screen.getByRole("scrollbar");

    scroller.scrollTop = 600;
    scroller.dispatchEvent(new Event("scroll"));
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    act(() => {
      FakeResizeObserver.instances[0].notify();
    });

    expect(thumb).toHaveAttribute("aria-valuenow", "100");
    expect(onVisibleChange).toHaveBeenLastCalledWith(true);
  });
});

describe("TableScrollbar pointer and keyboard controls", () => {
  test("drags the thumb and ends the drag", () => {
    expect.hasAssertions();

    const { scroller } = makeScroller();
    renderScrollbar(scroller);
    {
      const thumb = screen.getByRole("scrollbar"),
        setPointerCapture = vi.fn();
      Object.defineProperty(thumb, "setPointerCapture", {
        configurable: true,
        value: setPointerCapture,
      });

      fireEvent.pointerMove(thumb, { clientY: 10 });
      fireEvent.pointerDown(thumb, { clientY: 50, pointerId: DRAG_POINTER_ID });

      expect(setPointerCapture).toHaveBeenCalledWith(DRAG_POINTER_ID);

      fireEvent.pointerMove(thumb, { clientY: 100 });

      expect(scroller.scrollTop).toBeGreaterThan(0);

      {
        const afterDrag = scroller.scrollTop;
        fireEvent.pointerMove(thumb, { clientY: 200 });

        expect(scroller.scrollTop).toBeGreaterThan(afterDrag);

        fireEvent.pointerUp(thumb);
        fireEvent.pointerMove(thumb, { clientY: 300 });

        expect(scroller.scrollTop).toBeGreaterThan(afterDrag);
      }

      expect(scroller.scrollTop).toBeLessThan(MAX_SCROLL_TOP);

      fireEvent.pointerDown(thumb, { clientY: 50, pointerId: 5 });
      fireEvent.pointerCancel(thumb);
      fireEvent.pointerMove(thumb, { clientY: 300 });
    }
  });

  test("ignores a thumb press or move without a scroller", () => {
    expect.hasAssertions();

    const { scroller } = makeScroller(),
      { scrollRef } = renderScrollbar(scroller),
      thumb = screen.getByRole("scrollbar");

    scrollRef.current = undefined as unknown as HTMLDivElement;
    {
      const notCancelled = fireEvent.pointerDown(thumb, { clientY: 50 });

      expect(notCancelled).toBe(false);
    }
    fireEvent.pointerMove(thumb, { clientY: 60 });
    fireEvent.keyDown(thumb, { key: "ArrowDown" });
  });

  test("moves the thumb with keys and pages the table", () => {
    expect.hasAssertions();

    const { scroller } = makeScroller(),
      onFirstRow = vi.fn(),
      onLastRow = vi.fn(),
      onPage = vi.fn();
    renderScrollbar(scroller, { onFirstRow, onLastRow, onPage });
    {
      const thumb = screen.getByRole("scrollbar");

      fireEvent.keyDown(thumb, { key: "ArrowDown" });

      expect(scroller.scrollTop).toBe(DEFAULT_ROW_HEIGHT);

      fireEvent.keyDown(thumb, { key: "ArrowUp" });

      expect(scroller.scrollTop).toBe(0);

      fireEvent.keyDown(thumb, { key: "PageDown" });
      fireEvent.keyDown(thumb, { key: "PageUp" });
      fireEvent.keyDown(thumb, { key: "Home" });
      fireEvent.keyDown(thumb, { key: "End" });
    }

    expect(onPage.mock.calls).toEqual([[1], [-1]]);
    expect(onFirstRow).toHaveBeenCalledTimes(1);
    expect(onLastRow).toHaveBeenCalledTimes(1);
  });

  test("jumps when the track is pressed and ignores child-target presses", () => {
    expect.hasAssertions();

    const { scroller } = makeScroller();
    renderScrollbar(scroller);
    {
      const track = document.querySelector<HTMLElement>(".table-vtrack")!;
      track.getBoundingClientRect = () =>
        ({
          bottom: 400,
          height: 300,
          left: 0,
          right: 10,
          toJSON: () => ({}),
          top: 100,
          width: 10,
          x: 0,
          y: 100,
        }) as DOMRect;

      fireEvent.pointerDown(track, { clientY: 250 });

      expect(scroller.scrollTop).toBeGreaterThan(0);

      Object.defineProperty(scroller, "scrollHeight", {
        configurable: true,
        value: 400,
      });
      fireEvent.scroll(scroller);
      fireEvent.pointerDown(track, { clientY: 200 });
    }
  });
});
