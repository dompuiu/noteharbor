import { type Mock, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import TableScrollbar from "../../src/components/table-scrollbar";
import domTypeGuards from "../../src/lib/dom-guards";

type ScrollbarProperties = Parameters<typeof TableScrollbar>[0];

interface ScrollerOptions {
  readonly clientHeight?: number;
  readonly scrollHeight?: number;
}

interface RenderScrollbarOptions {
  readonly overrides?: Readonly<Partial<ScrollbarProperties>>;
  readonly scroller?: LockedHTMLDivElement;
}

type RenderScrollbarResult = ReturnType<typeof render> & {
  readonly onVisibleChange: Mock<() => void>;
  readonly props: ScrollbarProperties;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
};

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
  setScrollerHeaderLookup = function setScrollerHeaderLookup(
    scroller: LockedHTMLDivElement,
    header: LockedHTMLTableSectionElement,
  ): void {
    const querySelector = vi.fn(
      (selector: string): LockedHTMLElement | undefined => {
        if (selector === "thead") {
          return header;
        }
        return undefined;
      },
    );
    Reflect.set(scroller, "querySelector", querySelector);
  },
  makeScroller = function makeScroller({
    clientHeight = DEFAULT_CLIENT_HEIGHT,
    scrollHeight = DEFAULT_SCROLL_HEIGHT,
  }: ScrollerOptions = {}): {
    header: HTMLTableSectionElement;
    scroller: HTMLDivElement;
  } {
    const header = document.createElement("thead"),
      scroller = document.createElement("div");

    defineScrollerProperty(header, "offsetHeight", DEFAULT_HEADER_HEIGHT);
    defineScrollerProperty(scroller, "clientHeight", clientHeight);
    defineScrollerProperty(scroller, "scrollHeight", scrollHeight);
    scroller.scrollTop = 0;
    setScrollerHeaderLookup(scroller, header);
    return { header, scroller };
  },
  createScrollReference = function createScrollReference(
    scroller?: LockedHTMLDivElement,
  ): LockedReferenceObject<LockedHTMLDivElement | null> {
    return { current: scroller ?? document.documentElement.parentElement };
  },
  createScrollbarProperties = function createScrollbarProperties(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    onVisibleChange: () => void,
    overrides: NonNullable<RenderScrollbarOptions["overrides"]>,
  ): ScrollbarProperties {
    return {
      ariaControls: "notes-table",
      loading: false,
      onVisibleChange,
      rowCount: 20,
      rowHeight: DEFAULT_ROW_HEIGHT,
      scrollRef: scrollReference,
      ...overrides,
    };
  },
  renderScrollbar = function renderScrollbar({
    overrides = {},
    scroller,
  }: RenderScrollbarOptions = {}): RenderScrollbarResult {
    const scrollReference = createScrollReference(scroller),
      onVisibleChange = vi.fn<() => void>(),
      properties = createScrollbarProperties(
        scrollReference,
        onVisibleChange,
        overrides,
      ),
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
  },
  scrollbarSupport = {
    TRACK_SCROLL_HEIGHT,
    cancelSecondPointerDrag,
    continueDragAndEnd,
    defineScrollerProperty,
    dragThumb,
    expectReloadedShortOverflowHidden,
    expectShortTrackHidden,
    makeScroller,
    positionScrollbarTrack,
    pressPageAndEdgeKeys,
    pressVerticalArrowKeys,
    renderScrollbar,
    requireElement,
    setupTest,
    stubPointerCapture,
  };

export default scrollbarSupport;
