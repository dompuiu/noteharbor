/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Column pan tests drive pointer events against a fake scroll element. */
import { describe, expect, test, vi } from "vitest";
import useColumnPan, { COLUMN_SCROLL_STEP } from "../src/lib/use-column-pan";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";

type Pan = ReturnType<typeof useColumnPan>;

const DEFAULT_CLIENT_WIDTH = 200,
  DEFAULT_POINTER_ID = 1,
  DEFAULT_POINTER_X = 50,
  DEFAULT_SCROLL_WIDTH = 600,
  EXPECTED_COLUMN_SCROLL_STEP = 200,
  EXPECTED_PAN_SCROLL_STOP = 30,
  HUNDRED_PIXEL_PAN = 100,
  NARROW_SCROLL_WIDTH = 150,
  START_SCROLL_LEFT = 10,
  TWENTY_FIVE_PIXEL_PAN = 25,
  TEN_PIXEL_PAN = 10,
  POINTER_MOVE_X = 20,
  SMALL_POINTER_MOVE_X = 51,
  { flushStagedWrites } = solidHarness,
  absentScroller = function absentScroller(): LockedHTMLDivElement | undefined {
    const scrollers = new Map<number, LockedHTMLDivElement>();
    return scrollers.get(0);
  },
  missingElement = function missingElement(): null {
    const found = document.querySelector(".column-pan-missing-element");
    if (found instanceof Element) {
      throw new TypeError("Expected missing selector to match no element");
    }
    return found;
  },
  requirePan = function requirePan(pan: Pan | undefined): Pan {
    if (pan === undefined) {
      throw new TypeError("Column pan hook did not initialize");
    }
    return pan;
  },
  createHarness = function createHarness(): {
    readonly pan: Pan;
    readonly setScroller: (element: LockedHTMLDivElement | null) => void;
    readonly scrollRef: { current: LockedHTMLDivElement | null };
    readonly setMeasure: (measure: unknown) => void;
    readonly onPanEnd: ReturnType<typeof vi.fn<() => void>>;
  } {
    const scrollReference: { current: LockedHTMLDivElement | null } = {
        current: missingElement(),
      },
      [measure, setMeasureSignal] = createSignal<unknown>(1),
      onPanEnd = vi.fn<() => void>(),
      state: { pan: Pan | undefined } = { pan: undefined },
      Harness = function Harness(): JSX.Element {
        state.pan = useColumnPan({
          measure: () => measure(),
          onPanEnd,
          scrollRef: scrollReference,
        });
        return <div>pan</div>;
      };
    render(() => <Harness />);
    return {
      onPanEnd,
      pan: requirePan(state.pan),
      scrollRef: scrollReference,
      setMeasure: function setMeasure(next: unknown): void {
        setMeasureSignal(next);
      },
      setScroller: function setScroller(
        element: LockedHTMLDivElement | null,
      ): void {
        scrollReference.current = element;
      },
    };
  },
  makeScroller = function makeScroller(
    options: Readonly<{
      readonly scrollWidth?: number;
      readonly withScrollTo?: boolean;
    }> = {},
  ): HTMLDivElement & {
    readonly scrollToMock?: ReturnType<typeof vi.fn>;
  } {
    const scroller = document.createElement("div");
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: DEFAULT_CLIENT_WIDTH,
      },
      scrollWidth: {
        configurable: true,
        value: options.scrollWidth ?? DEFAULT_SCROLL_WIDTH,
      },
      setPointerCapture: {
        configurable: true,
        value: vi.fn(),
      },
    });
    scroller.scrollLeft = 0;
    if (options.withScrollTo !== false) {
      const mock = vi.fn((optionsValue?: ScrollToOptions) => {
        if (optionsValue?.left !== undefined) {
          scroller.scrollLeft = optionsValue.left;
        }
      });
      Object.defineProperties(scroller, {
        scrollTo: {
          configurable: true,
          value: mock,
        },
        scrollToMock: { value: mock },
      });
    }
    document.body.append(scroller);
    return scroller;
  },
  pointer = function pointer(
    options: Readonly<{
      readonly button?: number;
      readonly clientX?: number;
      readonly currentTarget: LockedEventTarget;
      readonly pointerId?: number;
      readonly pointerType?: string;
      readonly target?: LockedEventTarget;
    }>,
  ): LockedDOMPointerEvent<LockedHTMLDivElement> {
    const target = options.target ?? options.currentTarget;
    return {
      altKey: false,
      bubbles: true,
      button: options.button ?? 0,
      buttons: 0,
      cancelable: true,
      clientX: options.clientX ?? DEFAULT_POINTER_X,
      clientY: 0,
      ctrlKey: false,
      currentTarget: options.currentTarget,
      defaultPrevented: false,
      eventPhase: 0,
      isPrimary: true,
      metaKey: false,
      pointerId: options.pointerId ?? DEFAULT_POINTER_ID,
      pointerType: options.pointerType ?? "mouse",
      preventDefault: vi.fn<() => void>(),
      relatedTarget: target,
      shiftKey: false,
      stopPropagation: vi.fn<() => void>(),
      target,
      timeStamp: 0,
      type: "pointerdown",
    };
  },
  runSyncTest = function runSyncTest(): void {
    const harness = createHarness(),
      scroller = makeScroller(),
      noScrollTo = makeScroller({ withScrollTo: false }),
      narrow = makeScroller({ scrollWidth: NARROW_SCROLL_WIDTH }),
      replacement = makeScroller();

    expect(harness.pan.syncColumnScroll(absentScroller())).toBe(false);
    expect(harness.pan.panColumnsBy(TEN_PIXEL_PAN)).toBe(false);
    expect(harness.pan.panColumnsToEdge(true)).toBe(false);

    harness.pan.resetColumnScroll();
    harness.setScroller(scroller);

    expect(harness.pan.syncColumnScroll(scroller)).toBe(true);

    flushStagedWrites();

    expect(harness.pan.columnPanAvailable()).toBe(true);
    expect(scroller.classList.contains("is-overflowing")).toBe(true);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(false);
    expect(scroller.classList.contains("is-scrolled-end")).toBe(false);

    scroller.scrollLeft = 400;
    harness.pan.syncColumnScroll(scroller);

    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
    expect(scroller.classList.contains("is-scrolled-end")).toBe(true);

    scroller.scrollLeft = START_SCROLL_LEFT;

    expect(harness.pan.syncColumnScroll(scroller)).toBe(true);
    expect(harness.pan.panColumnsBy(HUNDRED_PIXEL_PAN)).toBe(true);
    expect(scroller.scrollToMock).toHaveBeenCalledWith({
      behavior: "smooth",
      left: START_SCROLL_LEFT + HUNDRED_PIXEL_PAN,
    });

    harness.pan.panColumnsToEdge(true);

    expect(scroller.scrollToMock).toHaveBeenLastCalledWith({
      behavior: "smooth",
      left: DEFAULT_SCROLL_WIDTH - DEFAULT_CLIENT_WIDTH,
    });

    harness.pan.panColumnsToEdge(false);

    expect(scroller.scrollToMock).toHaveBeenLastCalledWith({
      behavior: "smooth",
      left: 0,
    });

    harness.pan.resetColumnScroll();

    expect(scroller.scrollLeft).toBe(0);

    harness.setScroller(replacement);
    replacement.scrollLeft = START_SCROLL_LEFT;
    harness.pan.resetColumnScroll();

    expect(replacement.scrollLeft).toBe(0);
    expect(replacement.classList.contains("is-overflowing")).toBe(true);

    harness.setScroller(noScrollTo);

    expect(harness.pan.panColumnsBy(TWENTY_FIVE_PIXEL_PAN)).toBe(true);
    expect(noScrollTo.scrollLeft).toBe(TWENTY_FIVE_PIXEL_PAN);

    harness.setScroller(scroller);
    harness.setScroller(narrow);
    harness.pan.syncColumnScroll(narrow);
    flushStagedWrites();

    expect(harness.pan.columnPanAvailable()).toBe(false);

    harness.setScroller(scroller);
    harness.pan.syncColumnScroll(scroller);
    harness.setMeasure(2);
    flushStagedWrites();

    expect(harness.pan.columnPanAvailable()).toBe(true);
  },
  runCacheTest = function runCacheTest(): void {
    const harness = createHarness(),
      scroller = makeScroller(),
      toggle = vi.spyOn(scroller.classList, "toggle");
    let scrollWidth = DEFAULT_SCROLL_WIDTH,
      widthReads = 0;
    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        get: () => {
          widthReads += 1;
          return DEFAULT_CLIENT_WIDTH;
        },
      },
      scrollWidth: {
        configurable: true,
        get: () => {
          widthReads += 1;
          return scrollWidth;
        },
      },
    });
    harness.setScroller(scroller);
    harness.pan.syncColumnScroll(scroller);
    flushStagedWrites();
    widthReads = 0;
    scroller.scrollLeft = START_SCROLL_LEFT;
    harness.pan.syncColumnScroll(scroller);
    flushStagedWrites();

    expect(widthReads).toBe(0);
    expect(scroller.classList.contains("is-scrolled-x")).toBe(true);
    expect(scroller.classList.contains("is-scrolled-end")).toBe(false);

    toggle.mockClear();
    harness.pan.syncColumnScroll(scroller);
    toggle.mockRestore();

    expect(toggle).not.toHaveBeenCalled();
    expect(widthReads).toBe(0);

    scrollWidth = NARROW_SCROLL_WIDTH;
    harness.setMeasure(2);
    flushStagedWrites();

    expect(widthReads).toBeGreaterThan(0);
    expect(harness.pan.columnPanAvailable()).toBe(false);
    expect(scroller.classList.contains("is-overflowing")).toBe(false);
  },
  runPointerTest = function runPointerTest(): void {
    vi.useFakeTimers();
    const harness = createHarness(),
      scroller = makeScroller(),
      input = document.createElement("input"),
      mouseDown = pointer({ currentTarget: scroller }),
      moveEvent = pointer({
        clientX: POINTER_MOVE_X,
        currentTarget: scroller,
        pointerId: DEFAULT_POINTER_ID,
        target: scroller,
      }),
      click = pointer({ currentTarget: scroller }),
      secondClick = pointer({ currentTarget: scroller }),
      removeAllRanges = vi.spyOn(Selection.prototype, "removeAllRanges");
    scroller.append(input);
    harness.setScroller(scroller);
    harness.pan.syncColumnScroll(scroller);
    // Ignore non-left, touch, non-overflowing, ignored targets and missing scroller.
    harness.pan.handleColumnPanPointerDown(
      pointer({ button: 1, currentTarget: scroller, target: scroller }),
    );
    harness.pan.handleColumnPanPointerDown(
      pointer({
        currentTarget: scroller,
        pointerType: "touch",
        target: scroller,
      }),
    );
    harness.pan.handleColumnPanPointerDown(
      pointer({ currentTarget: scroller, target: input }),
    );
    harness.setScroller(missingElement());
    harness.pan.handleColumnPanPointerDown(
      pointer({ currentTarget: scroller }),
    );
    harness.setScroller(scroller);
    // Pointer move without an active pan is ignored.
    harness.pan.handleColumnPanPointerMove(
      pointer({
        clientX: SMALL_POINTER_MOVE_X,
        currentTarget: scroller,
        pointerId: DEFAULT_POINTER_ID,
      }),
    );
    // Start a pan.
    harness.pan.handleColumnPanPointerDown(
      pointer({
        clientX: DEFAULT_POINTER_X,
        currentTarget: scroller,
        target: scroller,
      }),
    );
    // Mouse down while active prevents default.
    harness.pan.handleColumnPanMouseDown(mouseDown);

    expect(mouseDown.preventDefault).toHaveBeenCalledTimes(1);

    // Movement under slop does nothing.
    harness.pan.handleColumnPanPointerMove(
      pointer({
        clientX: SMALL_POINTER_MOVE_X,
        currentTarget: scroller,
        pointerId: DEFAULT_POINTER_ID,
      }),
    );

    expect(scroller.classList.contains("is-panning")).toBe(false);

    harness.pan.handleColumnPanPointerMove(moveEvent);

    expect(scroller.classList.contains("is-panning")).toBe(true);
    expect(scroller.scrollLeft).toBe(EXPECTED_PAN_SCROLL_STOP);

    harness.pan.handleColumnPanPointerMove(
      pointer({
        clientX: Number.POSITIVE_INFINITY,
        currentTarget: scroller,
        pointerId: DEFAULT_POINTER_ID,
        target: scroller,
      }),
    );

    expect(removeAllRanges).toHaveBeenCalledTimes(1);
    expect(moveEvent.preventDefault).toHaveBeenCalled();

    // Wrong pointer id stops nothing.
    harness.pan.scrollHandlers.onPointerUp(
      pointer({ currentTarget: scroller, pointerId: 2 }),
    );

    expect(scroller.classList.contains("is-panning")).toBe(true);

    // Pointer up ends pan and suppresses the next click.
    harness.pan.scrollHandlers.onPointerUp(
      pointer({ currentTarget: scroller, pointerId: DEFAULT_POINTER_ID }),
    );

    expect(scroller.classList.contains("is-panning")).toBe(false);
    expect(harness.onPanEnd).toHaveBeenCalledTimes(1);

    harness.pan.handleColumnPanClickCapture(click);

    expect(click.preventDefault).toHaveBeenCalledTimes(1);
    expect(click.stopPropagation).toHaveBeenCalledTimes(1);

    harness.pan.handleColumnPanClickCapture(secondClick);

    expect(secondClick.preventDefault).not.toHaveBeenCalled();

    // Cancel on window blur ends an active pan.
    harness.pan.handleColumnPanPointerDown(
      pointer({
        clientX: DEFAULT_POINTER_X,
        currentTarget: scroller,
        target: scroller,
      }),
    );
    dispatchEvent(new Event("blur"));

    expect(scroller.classList.contains("is-panning")).toBe(false);

    dispatchEvent(new Event("blur"));
    harness.pan.scrollHandlers.onPointerCancel();
    harness.pan.handleColumnPanPointerEnd();
    vi.advanceTimersByTime(1);
    // Pan stops when pointer capture is lost without a pointer event.
    harness.pan.handleColumnPanPointerDown(
      pointer({
        clientX: DEFAULT_POINTER_X,
        currentTarget: scroller,
        target: scroller,
      }),
    );
    harness.pan.handleColumnPanPointerMove(
      pointer({
        clientX: TEN_PIXEL_PAN,
        currentTarget: scroller,
        pointerId: DEFAULT_POINTER_ID,
      }),
    );
    harness.pan.scrollHandlers.onLostPointerCapture();

    expect(scroller.classList.contains("is-panning")).toBe(false);
  };

describe("column pan hook", () => {
  test("tracks overflow classes and scrolls columns", () => {
    expect.hasAssertions();

    runSyncTest();
  });

  test("handles pointer pan gestures, click suppression and cancellation", () => {
    expect.hasAssertions();

    runPointerTest();
  });

  test("caches overflow metrics and skips class writes on vertical scroll", () => {
    expect.hasAssertions();

    runCacheTest();
  });

  test("uses a sensible default column scroll step", () => {
    expect.hasAssertions();

    expect(COLUMN_SCROLL_STEP).toBe(EXPECTED_COLUMN_SCROLL_STEP);
  });
});
