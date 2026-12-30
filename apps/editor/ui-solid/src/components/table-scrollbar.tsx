/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scrollbar owns viewport metrics, observed sizes, drag state and rAF scroll subscription. */
import { Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import PERCENT_SCALE from "../lib/percent";
import domTypeGuards from "../lib/dom-guards";

interface ScrollbarProperties {
  readonly ariaControls: string;
  readonly loading: () => boolean;
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
  readonly onPage?: (direction: number) => void;
  readonly onScrollFrame?: () => void;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly rowCount: () => number;
  readonly rowHeight: number;
  readonly scrollRef: { current: LockedHTMLDivElement | null };
}

interface ScrollState {
  readonly bottom: number;
  readonly thumbHeight: number;
  readonly thumbTop: number;
  readonly top: number;
  readonly valueNow: number;
  readonly visible: boolean;
}

interface Metrics {
  readonly max: number;
  readonly range: number;
  readonly thumbHeight: number;
}

interface Geometry extends Metrics {
  readonly top: number;
}

interface ObservedSizes {
  clientHeight: number;
  header: number;
  scrollHeight: number;
}

interface ObservedSizeState {
  readonly content: object | null;
  readonly header: object | null;
  readonly observed: ObservedSizes;
  readonly scroller: object;
  readonly seen: Set<keyof ObservedSizes>;
}

interface DragState {
  readonly startScrollTop: number;
  readonly startY: number;
}

interface ThumbEdgeCallbacks {
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
}

const BASE_OBSERVED_KEY_COUNT = 2,
  HEADER_OBSERVED_KEY_COUNT = 1,
  applyObservedSizes = function applyObservedSizes(
    entries: readonly ResizeObserverEntry[],
    state: Readonly<ObservedSizeState>,
  ): number {
    const applyEntry = function applyEntry(entry: ResizeObserverEntry): number {
      let key: keyof ObservedSizes = "clientHeight";
      switch (entry.target) {
        case state.scroller: {
          key = "clientHeight";
          break;
        }
        case state.header: {
          key = "header";
          break;
        }
        case state.content: {
          key = "scrollHeight";
          break;
        }
        default: {
          return 0;
        }
      }
      const box = entry.borderBoxSize.at(0);
      if (box === undefined) {
        return -1;
      }
      state.observed[key] = box.blockSize;
      state.seen.add(key);
      return 1;
    };
    let matched = 0;
    for (const entry of entries) {
      matched += applyEntry(entry);
    }
    return matched;
  },
  BOTTOM_GAP = 4,
  MIN_TRACK = 40,
  MIN_THUMB = 24,
  EMPTY_GEOMETRY: Geometry = {
    max: 0,
    range: 0,
    thumbHeight: 0,
    top: BOTTOM_GAP,
  },
  HIDDEN: ScrollState = {
    bottom: BOTTOM_GAP,
    thumbHeight: 0,
    thumbTop: 0,
    top: 0,
    valueNow: 0,
    visible: false,
  },
  createResizeObserver = function createResizeObserver(
    callback: ResizeObserverCallback,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    return new ResizeObserver(callback);
  },
  pageDirectionForKey = function pageDirectionForKey(
    key: string,
  ): 1 | -1 | undefined {
    if (key === "PageDown") {
      return 1;
    }
    if (key === "PageUp") {
      return -1;
    }
    return undefined;
  },
  preventAndStop = function preventAndStop(
    event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
    event.stopPropagation();
  },
  doesHandleArrowScrollKey = function doesHandleArrowScrollKey(
    event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
    scroller: LockedHTMLDivElement,
    rowHeight: number,
  ): boolean {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      Reflect.set(scroller, "scrollTop", scroller.scrollTop + rowHeight);
      return true;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      Reflect.set(scroller, "scrollTop", scroller.scrollTop - rowHeight);
      return true;
    }
    return false;
  },
  doesHandlePageKey = function doesHandlePageKey(
    event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
    onPage: ((direction: number) => void) | undefined,
  ): boolean {
    const direction = pageDirectionForKey(event.key);
    if (direction === undefined) {
      return false;
    }
    preventAndStop(event);
    onPage?.(direction);
    return true;
  },
  handleThumbEdgeKey = function handleThumbEdgeKey(
    event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
    callbacks: ThumbEdgeCallbacks,
  ): void {
    if (event.key === "Home") {
      preventAndStop(event);
      callbacks.onFirstRow?.();
      return;
    }
    if (event.key !== "End") {
      return;
    }
    preventAndStop(event);
    callbacks.onLastRow?.();
  },
  pointerTrackRatio = function pointerTrackRatio(
    clientY: number,
    target: HTMLElement,
    current: Metrics,
  ): number {
    const offset =
        clientY - target.getBoundingClientRect().top - current.thumbHeight / 2,
      unclamped = offset / current.range;
    return Math.min(1, Math.max(0, unclamped));
  },
  geometryFromSizes = function geometryFromSizes(
    clientHeight: number,
    scrollHeight: number,
    header: number,
  ): Geometry | undefined {
    const max = scrollHeight - clientHeight,
      top = header + BOTTOM_GAP,
      trackHeight = Math.max(0, clientHeight - top - BOTTOM_GAP),
      thumbHeight = Math.max(
        MIN_THUMB,
        Math.min(trackHeight, (clientHeight / scrollHeight) * trackHeight),
      ),
      range = Math.max(1, trackHeight - thumbHeight);
    if (max <= 1 || trackHeight <= MIN_TRACK) {
      return undefined;
    }
    return {
      max,
      range,
      thumbHeight,
      top,
    };
  },
  buildGeometry = function buildGeometry(
    scroller: LockedHTMLDivElement,
  ): Geometry | undefined {
    return geometryFromSizes(
      scroller.clientHeight,
      scroller.scrollHeight,
      scroller.querySelector("thead")?.offsetHeight ?? 0,
    );
  },
  scrollScrollerFor = function scrollScrollerFor(
    properties: Readonly<ScrollbarProperties>,
  ): LockedHTMLDivElement | null {
    return properties.scrollRef.current;
  },
  TableScrollbar = function TableScrollbar(
    properties: ScrollbarProperties,
  ): JSX.Element {
    const [scroll, setScroll] = createSignal<ScrollState>(HIDDEN),
      geometry: { current: Geometry } = { current: EMPTY_GEOMETRY },
      thumbDrag: { current: DragState | undefined } = { current: undefined },
      hide = function hide(): void {
        geometry.current = EMPTY_GEOMETRY;
        setScroll((current) => {
          if (current.visible) {
            return { ...current, visible: false };
          }
          return current;
        });
      },
      publish = function publish(scroller: LockedHTMLDivElement): void {
        if (geometry.current.max <= 0) {
          return;
        }
        const { current } = geometry,
          ratio = Math.min(1, Math.max(0, scroller.scrollTop / current.max)),
          next: ScrollState = {
            bottom: BOTTOM_GAP,
            thumbHeight: current.thumbHeight,
            thumbTop: ratio * current.range,
            top: current.top,
            valueNow: Math.round(ratio * PERCENT_SCALE),
            visible: true,
          };
        setScroll((previous) => {
          if (
            previous.visible === next.visible &&
            previous.top === next.top &&
            previous.bottom === next.bottom &&
            previous.thumbHeight === next.thumbHeight &&
            previous.thumbTop === next.thumbTop &&
            previous.valueNow === next.valueNow
          ) {
            return previous;
          }
          return next;
        });
      },
      applyGeometry = function applyGeometry(
        scroller: LockedHTMLDivElement,
        next: Geometry | undefined,
      ): void {
        if (next === undefined) {
          hide();
          return;
        }
        geometry.current = next;
        publish(scroller);
      },
      measure = function measure(scroller: LockedHTMLDivElement): void {
        applyGeometry(scroller, buildGeometry(scroller));
      },
      handleKey = function handleKey(
        event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
      ): void {
        const scroller = properties.scrollRef.current;
        if (
          !scroller ||
          doesHandleArrowScrollKey(event, scroller, properties.rowHeight) ||
          doesHandlePageKey(event, properties.onPage)
        ) {
          return;
        }
        handleThumbEdgeKey(event, {
          onFirstRow: properties.onFirstRow,
          onLastRow: properties.onLastRow,
        });
      },
      thumbDown = function thumbDown(
        event: LockedDOMPointerEvent<LockedHTMLButtonElement>,
      ): void {
        event.preventDefault();
        event.stopPropagation();
        const target = event.currentTarget,
          scroller = properties.scrollRef.current;
        if (!scroller || !(target instanceof HTMLButtonElement)) {
          return;
        }
        thumbDrag.current = {
          startScrollTop: scroller.scrollTop,
          startY: event.clientY,
        };
        target.setPointerCapture(event.pointerId);
      },
      thumbMove = function thumbMove(
        event: LockedDOMPointerEvent<LockedHTMLButtonElement>,
      ): void {
        const drag = thumbDrag.current,
          scroller = properties.scrollRef.current,
          { current } = geometry;
        if (!drag || !scroller || current.max <= 0 || current.range <= 0) {
          return;
        }
        Reflect.set(
          scroller,
          "scrollTop",
          drag.startScrollTop +
            ((event.clientY - drag.startY) * current.max) / current.range,
        );
      },
      thumbEnd = function thumbEnd(): void {
        thumbDrag.current = undefined;
      },
      trackDown = function trackDown(
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ): void {
        if (event.target !== event.currentTarget) {
          return;
        }
        const target = event.currentTarget,
          scroller = properties.scrollRef.current,
          { current } = geometry;
        if (
          !scroller ||
          !(target instanceof HTMLElement) ||
          current.max <= 0 ||
          current.range <= 0
        ) {
          return;
        }
        Reflect.set(
          scroller,
          "scrollTop",
          pointerTrackRatio(event.clientY, target, current) * current.max,
        );
      },
      subscribe = function subscribe(
        scroller: LockedHTMLDivElement,
      ): () => void {
        let frame = 0,
          isMeasurePending = false,
          isScrollPending = false;
        const runFrame = function runFrame(): void {
            frame = 0;
            if (isMeasurePending) {
              isMeasurePending = false;
              measure(scroller);
            } else {
              publish(scroller);
            }
            if (!isScrollPending) {
              return;
            }
            isScrollPending = false;
            properties.onScrollFrame?.();
          },
          schedule = function schedule(isMeasureNeeded: boolean): void {
            if (isMeasureNeeded) {
              isMeasurePending = true;
            } else {
              isScrollPending = true;
            }
            if (frame === 0) {
              frame = requestAnimationFrame(runFrame);
            }
          },
          onScroll = function onScroll(): void {
            schedule(false);
          },
          onResize = function onResize(): void {
            schedule(true);
          },
          header = scroller.querySelector("thead"),
          content = scroller.querySelector(".table-scroll-content"),
          observedState: ObservedSizeState = {
            content,
            header,
            observed: {
              clientHeight: 0,
              header: 0,
              scrollHeight: 0,
            },
            scroller,
            seen: new Set<keyof ObservedSizes>(),
          },
          onObserve = function onObserve(
            entries: readonly ResizeObserverEntry[],
          ): void {
            if (entries.length === 0 || content === null) {
              measure(scroller);
              return;
            }
            if (applyObservedSizes(entries, observedState) < 0) {
              measure(scroller);
              return;
            }
            let expected = BASE_OBSERVED_KEY_COUNT;
            if (header !== null) {
              expected += HEADER_OBSERVED_KEY_COUNT;
            }
            if (observedState.seen.size < expected) {
              return;
            }
            const { observed } = observedState;
            applyGeometry(
              scroller,
              geometryFromSizes(
                observed.clientHeight,
                observed.scrollHeight,
                observed.header,
              ),
            );
          },
          observer = createResizeObserver(onObserve);
        if (!observer) {
          measure(scroller);
        }
        scroller.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        observer?.observe(domTypeGuards.requireElement(scroller));
        if (header) {
          observer?.observe(header);
        }
        if (content) {
          observer?.observe(content);
        }
        return (): void => {
          cancelAnimationFrame(frame);
          observer?.disconnect();
          scroller.removeEventListener("scroll", onScroll);
          window.removeEventListener("resize", onResize);
        };
      },
      state = (): ScrollState => scroll();

    createEffect(
      () => scrollScrollerFor(properties),
      (scroller): (() => void) | undefined => {
        if (!scroller) {
          return undefined;
        }
        return subscribe(scroller);
      },
    );

    // Row-count and loading changes alter scroll geometry without resizing.
    // Remeasure cached metrics without rebinding the scroll listener.
    createEffect(
      () => {
        const state = {
          loading: properties.loading(),
          rows: properties.rowCount(),
          scroller: properties.scrollRef.current,
        };
        return state;
      },
      (state): void => {
        if (
          state.scroller &&
          (typeof ResizeObserver === "undefined" ||
            !state.scroller.querySelector(".table-scroll-content"))
        ) {
          measure(state.scroller);
        }
      },
    );

    createEffect(
      () => scroll().visible,
      (isVisible) => {
        properties.onVisibleChange(isVisible);
      },
    );

    return (
      <Show when={state().visible}>
        <div
          class="table-vtrack"
          onPointerDown={trackDown}
          style={{
            bottom: `${String(state().bottom)}px`,
            top: `${String(state().top)}px`,
          }}
        >
          <button
            aria-controls={properties.ariaControls}
            aria-label="Scroll notes table vertically"
            aria-orientation="vertical"
            aria-valuemax={PERCENT_SCALE}
            aria-valuemin={0}
            aria-valuenow={state().valueNow}
            class="table-vthumb"
            onKeyDown={handleKey}
            onPointerCancel={thumbEnd}
            onPointerDown={thumbDown}
            onPointerMove={thumbMove}
            onPointerUp={thumbEnd}
            role="scrollbar"
            style={{
              height: `${String(state().thumbHeight)}px`,
              transform: `translateY(${String(state().thumbTop)}px)`,
            }}
            type="button"
          />
        </div>
      </Show>
    );
  };

export default TableScrollbar;
