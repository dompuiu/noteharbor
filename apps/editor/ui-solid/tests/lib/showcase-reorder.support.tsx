/* oxlint-disable eslint/sort-imports -- The showcase-reorder support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { type Mock, expect, vi } from "vitest";
import act from "../support/solid-act";
import { renderHook } from "../support/solid-testing-library";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useShowcaseReorder from "../../src/lib/showcase-reorder";

type ShowcaseReorderController = Readonly<
  ReturnType<typeof useShowcaseReorder>
>;

interface ReorderResult {
  readonly current: ShowcaseReorderController;
}

interface DragEventOptions {
  readonly clientX?: number;
  readonly clientY?: number;
  readonly currentTarget?: LockedHTMLElement;
  readonly relatedTarget?: LockedEventTarget;
}

interface ScrollerProperties extends PropertyDescriptorMap {
  readonly clientHeight: PropertyDescriptor;
  readonly scrollHeight: PropertyDescriptor;
}
const { makeShowcaseNode } = fixturesModule,
  THIRD_NODE_ID = 3,
  FOURTH_NODE_ID = 4,
  FIFTH_NODE_ID = 5,
  UNKNOWN_NODE_ID = 99,
  DEFAULT_RECT_WIDTH = 100,
  DEFAULT_RECT_HEIGHT = 100,
  DRAWER_SPRING_DELAY_MS = 450,
  DOCUMENT_SCROLL_HEIGHT = 5000,
  WINDOW_INNER_HEIGHT = 500,
  AUTO_SCROLL_STEP = 18,
  CONTAINER_CLIENT_X = 50,
  EDGE_OUTSIDE_CLIENT_X = 120,
  EDGE_INSIDE_CLIENT_X = 80,
  CLEAR_CONTAINER_CLIENT_X = 10,
  DRAWER_AFTER_ROW_CLIENT_Y = 80,
  DRAWER_TOP_ROW_CLIENT_Y = 10,
  AUTO_SCROLL_TOP_CLIENT_Y = 10,
  AUTO_SCROLL_BOTTOM_CLIENT_Y = 90,
  AUTO_SCROLL_WINDOW_BOTTOM_CLIENT_Y = 450,
  rect = function rect(): DOMRect {
    return {
      bottom: DEFAULT_RECT_HEIGHT,
      height: DEFAULT_RECT_HEIGHT,
      left: 0,
      right: DEFAULT_RECT_WIDTH,
      toJSON: () => ({}),
      top: 0,
      width: DEFAULT_RECT_WIDTH,
      x: 0,
      y: 0,
    };
  },
  isDragEvent = function isDragEvent(
    value: unknown,
  ): value is LockedShowcaseDragEvent {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "currentTarget" in value &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  buildDragEvent = function buildDragEvent(
    element: LockedHTMLElement,
    options: DragEventOptions,
  ): unknown {
    return {
      clientX: options.clientX ?? 0,
      clientY: options.clientY ?? 0,
      currentTarget: element,
      dataTransfer: {
        dropEffect: "",
        effectAllowed: "",
        setData: vi.fn<() => void>(),
      },
      preventDefault: vi.fn<() => void>(),
      relatedTarget: options.relatedTarget,
      stopPropagation: vi.fn<() => void>(),
    };
  },
  dragEvent = function dragEvent(
    options: DragEventOptions = {},
  ): LockedShowcaseDragEvent {
    const element = options.currentTarget ?? document.createElement("div"),
      event = buildDragEvent(element, options);
    Reflect.set(element, "getBoundingClientRect", () => rect());
    if (!isDragEvent(event)) {
      throw new TypeError("Expected a drag event");
    }
    return event;
  },
  node = function node(
    id: number,
    overrides: Readonly<Partial<DomainTypes.ShowcaseNode>> = {},
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note_id: id,
      ...overrides,
    });
  },
  advance = function advance(): void {
    act(() => {
      vi.advanceTimersByTime(DRAWER_SPRING_DELAY_MS);
    });
  },
  nodes = [node(1), node(2), node(THIRD_NODE_ID)],
  originalScrollHeight = Object.getOwnPropertyDescriptor(
    document.documentElement,
    "scrollHeight",
  ),
  originalInnerHeight = Object.getOwnPropertyDescriptor(
    globalThis,
    "innerHeight",
  ),
  pressEscape = function pressEscape(): void {
    act(() => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
  },
  scrollableProperties = function scrollableProperties(): ScrollerProperties {
    return {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 500 },
    };
  },
  scrollableScroller = function scrollableScroller(): {
    scrollBy: Mock;
    scroller: HTMLDivElement;
  } {
    const scrollBy = vi.fn(),
      scroller = document.createElement("div");
    Object.defineProperties(scroller, scrollableProperties());
    scroller.style.overflowY = "auto";
    Reflect.set(scroller, "scrollBy", scrollBy);
    scroller.getBoundingClientRect = (): DOMRect => rect();
    return { scrollBy, scroller };
  },
  stubWindowAutoScroll = function stubWindowAutoScroll(): Mock {
    const windowScroll = vi.fn();
    vi.stubGlobal("scrollBy", windowScroll);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      DOCUMENT_SCROLL_HEIGHT,
    );
    vi.spyOn(globalThis, "innerHeight", "get").mockReturnValue(
      WINDOW_INNER_HEIGHT,
    );
    return windowScroll;
  },
  autoScrollFixture = function autoScrollFixture(): {
    card: HTMLDivElement;
    scrollBy: Mock;
    windowScroll: Mock;
  } {
    const { scrollBy, scroller } = scrollableScroller(),
      card = document.createElement("div");

    scroller.append(card);
    document.body.append(scroller);
    {
      const windowScroll = stubWindowAutoScroll();
      return { card, scrollBy, windowScroll };
    }
  },
  dragStartWithCard = function dragStartWithCard(result: ReorderResult): void {
    act(() => {
      result.current.handleDragStart(dragEvent(), 1);
    });
  },
  dragOverElementAt = function dragOverElementAt(
    result: ReorderResult,
    element: LockedHTMLElement,
    clientY: number,
  ): void {
    act(() => {
      result.current.handleDragOver(
        dragEvent({ clientY, currentTarget: element }),
        FOURTH_NODE_ID,
      );
    });
  },
  expectCardAutoScroll = function expectCardAutoScroll(
    result: ReorderResult,
    card: LockedHTMLElement,
    scrollBy: unknown,
  ): void {
    dragStartWithCard(result);
    dragOverElementAt(result, card, AUTO_SCROLL_TOP_CLIENT_Y);

    expect(scrollBy).toHaveBeenCalledWith(0, -AUTO_SCROLL_STEP);

    dragOverElementAt(result, card, AUTO_SCROLL_BOTTOM_CLIENT_Y);

    expect(scrollBy).toHaveBeenLastCalledWith(0, AUTO_SCROLL_STEP);
  },
  expectWindowFallbackScroll = function expectWindowFallbackScroll(
    result: ReorderResult,
    windowScroll: unknown,
  ): void {
    const plain = document.createElement("div");
    document.body.append(plain);
    dragOverElementAt(result, plain, AUTO_SCROLL_TOP_CLIENT_Y);
    dragOverElementAt(result, plain, AUTO_SCROLL_WINDOW_BOTTOM_CLIENT_Y);

    expect(windowScroll).toHaveBeenCalledWith(0, -AUTO_SCROLL_STEP);
    expect(windowScroll).toHaveBeenLastCalledWith(0, AUTO_SCROLL_STEP);
  },
  expectAutoScroll = function expectAutoScroll(
    card: LockedHTMLElement,
    scrollBy: unknown,
    windowScroll: unknown,
  ): void {
    const { result } = renderHook(() =>
      useShowcaseReorder({ nodes: [node(1), node(FOURTH_NODE_ID)] }),
    );
    expectCardAutoScroll(result, card, scrollBy);
    expectWindowFallbackScroll(result, windowScroll);
  },
  restoreGlobals = function restoreGlobals(): void {
    if (originalScrollHeight) {
      Object.defineProperty(
        document.documentElement,
        "scrollHeight",
        originalScrollHeight,
      );
    } else {
      Reflect.deleteProperty(document.documentElement, "scrollHeight");
    }
    if (originalInnerHeight) {
      Object.defineProperty(globalThis, "innerHeight", originalInnerHeight);
    } else {
      Reflect.deleteProperty(globalThis, "innerHeight");
    }
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
      restoreGlobals();
    });
  },
  showcaseReorderSupport = {
    CLEAR_CONTAINER_CLIENT_X,
    CONTAINER_CLIENT_X,
    DRAWER_AFTER_ROW_CLIENT_Y,
    DRAWER_TOP_ROW_CLIENT_Y,
    EDGE_INSIDE_CLIENT_X,
    EDGE_OUTSIDE_CLIENT_X,
    FIFTH_NODE_ID,
    FOURTH_NODE_ID,
    THIRD_NODE_ID,
    UNKNOWN_NODE_ID,
    advance,
    autoScrollFixture,
    dragEvent,
    expectAutoScroll,
    node,
    nodes,
    pressEscape,
    setupTest,
  };

export default showcaseReorderSupport;
