import { type Mock, describe, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import TableScrollbar from "../../src/components/table-scrollbar";
import domTypeGuards from "../../src/lib/dom-guards";
import runWithSetupModule from "../support/run-with-setup";

const DEFAULT_CLIENT_HEIGHT = 400,
  DEFAULT_HEADER_HEIGHT = 40,
  DEFAULT_SCROLL_HEIGHT = 1000,
  MAX_SCROLL_TOP = 600,
  DRAG_POINTER_ID = 4,
  DEFAULT_ROW_HEIGHT = 30,
  SHORT_CLIENT_HEIGHT = 60,
  SHORT_SCROLL_HEIGHT = 600,
  TRACK_SCROLL_HEIGHT = 400,
  defineScrollerProperty = function defineScrollerProperty(
    element: LockedHTMLElement,
    name: string,
    value: number,
  ): void {
    Object.defineProperty(element, name, {
      configurable: true,
      value,
    });
  },
  makeScroller = function makeScroller({
    clientHeight = DEFAULT_CLIENT_HEIGHT,
    scrollHeight = DEFAULT_SCROLL_HEIGHT,
  }: { readonly clientHeight?: number; readonly scrollHeight?: number } = {}): {
    header: HTMLTableSectionElement;
    scroller: HTMLDivElement;
  } {
    const header = document.createElement("thead"),
      scroller = document.createElement("div");

    defineScrollerProperty(header, "offsetHeight", DEFAULT_HEADER_HEIGHT);
    defineScrollerProperty(scroller, "clientHeight", clientHeight);
    defineScrollerProperty(scroller, "scrollHeight", scrollHeight);
    scroller.scrollTop = 0;
    {
      const querySelector = vi.fn(
        (selector: string): HTMLElement | undefined => {
          if (selector === "thead") {
            return header;
          }
          return undefined;
        },
      );
      Reflect.set(scroller, "querySelector", querySelector);
      return { header, scroller };
    }
  },
  renderScrollbar = function renderScrollbar({
    overrides = {},
    scroller,
  }: {
    readonly overrides?: Readonly<
      Partial<Parameters<typeof TableScrollbar>[0]>
    >;
    readonly scroller?: LockedHTMLDivElement;
  } = {}): ReturnType<typeof render> & {
    readonly onVisibleChange: Mock;
    readonly props: Parameters<typeof TableScrollbar>[0];
    readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  } {
    const scrollReference: LockedReferenceObject<LockedHTMLDivElement | null> =
        {
          current: scroller ?? document.documentElement.parentElement,
        },
      onVisibleChange = vi.fn(),
      properties = {
        ariaControls: "notes-table",
        loading: false,
        onVisibleChange,
        rowCount: 20,
        rowHeight: DEFAULT_ROW_HEIGHT,
        scrollRef: scrollReference,
        ...overrides,
      },
      view = render(<TableScrollbar {...properties} />);
    return {
      ...view,
      onVisibleChange,
      props: properties,
      scrollRef: scrollReference,
    };
  },
  setupTest = function setupTest(): void {
    FakeResizeObserver.instances = [];
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  },
  setScrollerMetrics = function setScrollerMetrics(
    scroller: LockedHTMLDivElement,
    clientHeight: number,
    scrollHeight: number,
  ): void {
    defineScrollerProperty(scroller, "clientHeight", clientHeight);
    defineScrollerProperty(scroller, "scrollHeight", scrollHeight);
  },
  expectShortTrackHidden = function expectShortTrackHidden(): () => void {
    const short = makeScroller({
        clientHeight: SHORT_CLIENT_HEIGHT,
        scrollHeight: SHORT_SCROLL_HEIGHT,
      }),
      first = renderScrollbar({ scroller: short.scroller });

    expect(screen.queryByRole("scrollbar")).toBeNull();

    return first.unmount;
  },
  expectReloadedShortOverflowHidden =
    function expectReloadedShortOverflowHidden(): void {
      const { scroller } = makeScroller(),
        second = renderScrollbar({ scroller });

      expect(screen.getByRole("scrollbar")).toBeInTheDocument();

      setScrollerMetrics(scroller, SHORT_CLIENT_HEIGHT, SHORT_SCROLL_HEIGHT);
      second.rerender(<TableScrollbar {...second.props} loading />);

      expect(screen.queryByRole("scrollbar")).toBeNull();
      expect(second.onVisibleChange).toHaveBeenLastCalledWith(false);
    },
  stubPointerCapture = function stubPointerCapture(
    thumb: LockedElement,
  ): ReturnType<typeof vi.fn> {
    const setPointerCapture = vi.fn();

    Object.defineProperty(thumb, "setPointerCapture", {
      configurable: true,
      value: setPointerCapture,
    });
    return setPointerCapture;
  },
  dragThumb = function dragThumb(
    thumb: LockedElement,
    setPointerCapture: unknown,
    scroller: LockedHTMLDivElement,
  ): void {
    fireEvent.pointerMove(domTypeGuards.requireElement(thumb), { clientY: 10 });
    fireEvent.pointerDown(domTypeGuards.requireElement(thumb), {
      clientY: 50,
      pointerId: DRAG_POINTER_ID,
    });

    expect(setPointerCapture).toHaveBeenCalledWith(DRAG_POINTER_ID);

    fireEvent.pointerMove(domTypeGuards.requireElement(thumb), {
      clientY: 100,
    });

    expect(scroller.scrollTop).toBeGreaterThan(0);
  },
  continueDragAndEnd = function continueDragAndEnd(
    thumb: LockedElement,
    scroller: LockedHTMLDivElement,
  ): void {
    const afterDrag = scroller.scrollTop;

    fireEvent.pointerMove(domTypeGuards.requireElement(thumb), {
      clientY: 200,
    });

    expect(scroller.scrollTop).toBeGreaterThan(afterDrag);

    fireEvent.pointerUp(domTypeGuards.requireElement(thumb));
    fireEvent.pointerMove(domTypeGuards.requireElement(thumb), {
      clientY: 300,
    });

    expect(scroller.scrollTop).toBeGreaterThan(afterDrag);
    expect(scroller.scrollTop).toBeLessThan(MAX_SCROLL_TOP);
  },
  cancelSecondPointerDrag = function cancelSecondPointerDrag(
    thumb: LockedElement,
  ): void {
    fireEvent.pointerDown(domTypeGuards.requireElement(thumb), {
      clientY: 50,
      pointerId: 5,
    });
    fireEvent.pointerCancel(domTypeGuards.requireElement(thumb));
    fireEvent.pointerMove(domTypeGuards.requireElement(thumb), {
      clientY: 300,
    });
  },
  pressVerticalArrowKeys = function pressVerticalArrowKeys(
    thumb: LockedElement,
    scroller: LockedHTMLDivElement,
  ): void {
    fireEvent.keyDown(domTypeGuards.requireElement(thumb), {
      key: "ArrowDown",
    });

    expect(scroller.scrollTop).toBe(DEFAULT_ROW_HEIGHT);

    fireEvent.keyDown(domTypeGuards.requireElement(thumb), { key: "ArrowUp" });

    expect(scroller.scrollTop).toBe(0);
  },
  pressPageAndEdgeKeys = function pressPageAndEdgeKeys(
    thumb: LockedElement,
  ): void {
    fireEvent.keyDown(domTypeGuards.requireElement(thumb), { key: "PageDown" });
    fireEvent.keyDown(domTypeGuards.requireElement(thumb), { key: "PageUp" });
    fireEvent.keyDown(domTypeGuards.requireElement(thumb), { key: "Home" });
    fireEvent.keyDown(domTypeGuards.requireElement(thumb), { key: "End" });
  },
  positionScrollbarTrack = function positionScrollbarTrack(
    track: LockedHTMLElement,
  ): void {
    Reflect.set(track, "getBoundingClientRect", () => {
      const returnValue = {
        bottom: 400,
        height: 300,
        left: 0,
        right: 10,
        toJSON: (): Record<string, never> => ({}),
        top: 100,
        width: 10,
        x: 0,
        y: 100,
      };
      return returnValue;
    });
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (element === null || element === undefined) {
      throw new Error("Expected element to exist");
    }
    return element;
  };

describe("table scrollbar visibility", () => {
  test("reports visibility, observes the header, and cleans up", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller, header } = makeScroller(),
        { onVisibleChange, unmount } = renderScrollbar({ scroller }),
        thumb = screen.getByRole("scrollbar", {
          name: "Scroll notes table vertically",
        });

      expect(thumb).toHaveAttribute("aria-valuenow", "0");
      expect(thumb).toHaveAttribute("aria-controls", "notes-table");
      expect(onVisibleChange).toHaveBeenLastCalledWith(true);
      expect(FakeResizeObserver.instances[0].observed).toStrictEqual([
        scroller,
        header,
      ]);

      unmount();

      expect(FakeResizeObserver.instances[0].disconnected).toBe(true);
    });
  });

  test("stays hidden with no scroller, no overflow, or a short track", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const noScroller = renderScrollbar();

      expect(noScroller.container.firstChild).toBeNull();

      {
        const unmountShort = expectShortTrackHidden();

        expectReloadedShortOverflowHidden();
        unmountShort();
      }
    });
  });

  test("updates on scroll, resize, and observer events", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller } = makeScroller(),
        { onVisibleChange } = renderScrollbar({ scroller }),
        thumb = screen.getByRole("scrollbar");

      scroller.scrollTop = 600;
      scroller.dispatchEvent(new Event("scroll"));
      act(() => {
        dispatchEvent(new Event("resize"));
      });
      act(() => {
        FakeResizeObserver.instances[0].notify();
      });

      expect(thumb).toHaveAttribute("aria-valuenow", "100");
      expect(onVisibleChange).toHaveBeenLastCalledWith(true);
    });
  });
});

describe("table scrollbar pointer and keyboard controls", () => {
  test("drags the thumb and ends the drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller } = makeScroller();

      renderScrollbar({ scroller });

      {
        const thumb = screen.getByRole("scrollbar"),
          setPointerCapture = stubPointerCapture(thumb);

        dragThumb(thumb, setPointerCapture, scroller);
        continueDragAndEnd(thumb, scroller);
        cancelSecondPointerDrag(thumb);
      }
    });
  });

  test("ignores a thumb press or move without a scroller", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller } = makeScroller(),
        { scrollRef } = renderScrollbar({ scroller }),
        thumb = screen.getByRole("scrollbar");

      Reflect.set(scrollRef, "current", undefined);
      {
        const notCancelled = fireEvent.pointerDown(thumb, { clientY: 50 });

        expect(notCancelled).toBe(false);
      }
      fireEvent.pointerMove(thumb, { clientY: 60 });
      fireEvent.keyDown(thumb, { key: "ArrowDown" });
    });
  });

  test("moves the thumb with keys and pages the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller } = makeScroller(),
        onFirstRow = vi.fn<() => void>(),
        onLastRow = vi.fn<() => void>(),
        onPage = vi.fn<(direction: number) => void>();

      renderScrollbar({
        overrides: { onFirstRow, onLastRow, onPage },
        scroller,
      });

      {
        const thumb = screen.getByRole("scrollbar");

        pressVerticalArrowKeys(thumb, scroller);
        pressPageAndEdgeKeys(thumb);

        expect(onPage.mock.calls).toStrictEqual([[1], [-1]]);
        expect(onFirstRow).toHaveBeenCalledTimes(1);
        expect(onLastRow).toHaveBeenCalledTimes(1);
      }
    });
  });

  test("jumps when the track is pressed and ignores child-target presses", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller } = makeScroller();

      renderScrollbar({ scroller });

      {
        const track = requireElement(
          document.querySelector<HTMLElement>(".table-vtrack"),
        );

        positionScrollbarTrack(track);
        fireEvent.pointerDown(track, { clientY: 250 });

        expect(scroller.scrollTop).toBeGreaterThan(0);

        defineScrollerProperty(scroller, "scrollHeight", TRACK_SCROLL_HEIGHT);
        fireEvent.scroll(scroller);
        fireEvent.pointerDown(track, { clientY: 200 });
      }
    });
  });
});
