/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Scrollbar owns viewport metrics, drag state and rAF scroll subscription. */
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

interface DragState {
  readonly startScrollTop: number;
  readonly startY: number;
}

interface ThumbEdgeCallbacks {
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
}

const BOTTOM_GAP = 4,
  MIN_TRACK = 40,
  MIN_THUMB = 24,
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
  scrollSubscriptionStateFor = function scrollSubscriptionStateFor(
    properties: Readonly<ScrollbarProperties>,
  ): {
    readonly loading: boolean;
    readonly rows: number;
    readonly scroller: LockedHTMLDivElement | null;
  } {
    return {
      loading: properties.loading(),
      rows: properties.rowCount(),
      scroller: properties.scrollRef.current,
    };
  },
  TableScrollbar = function TableScrollbar(
    properties: ScrollbarProperties,
  ): JSX.Element {
    const [scroll, setScroll] = createSignal<ScrollState>(HIDDEN),
      metrics: { current: Metrics } = {
        current: { max: 0, range: 0, thumbHeight: 0 },
      },
      thumbDrag: { current: DragState | undefined } = { current: undefined },
      hide = function hide(): void {
        metrics.current = { max: 0, range: 0, thumbHeight: 0 };
        setScroll((current) => {
          if (current.visible) {
            return { ...current, visible: false };
          }
          return current;
        });
      },
      publish = function publish(
        scroller: LockedHTMLDivElement,
        max: number,
      ): void {
        const header = scroller.querySelector("thead")?.offsetHeight ?? 0,
          top = header + BOTTOM_GAP,
          trackHeight = Math.max(0, scroller.clientHeight - top - BOTTOM_GAP),
          thumbHeight = Math.max(
            MIN_THUMB,
            Math.min(
              trackHeight,
              (scroller.clientHeight / scroller.scrollHeight) * trackHeight,
            ),
          ),
          range = Math.max(1, trackHeight - thumbHeight),
          ratio = Math.min(
            1,
            Math.max(0, scroller.scrollTop / Math.max(1, max)),
          ),
          next: ScrollState = {
            bottom: BOTTOM_GAP,
            thumbHeight,
            thumbTop: ratio * range,
            top,
            valueNow: Math.round(ratio * PERCENT_SCALE),
            visible: true,
          };
        if (trackHeight <= MIN_TRACK) {
          hide();
        } else {
          metrics.current = { max, range, thumbHeight };
          setScroll((current) => {
            if (
              current.visible === next.visible &&
              current.top === next.top &&
              current.bottom === next.bottom &&
              current.thumbHeight === next.thumbHeight &&
              current.thumbTop === next.thumbTop &&
              current.valueNow === next.valueNow
            ) {
              return current;
            }
            return next;
          });
        }
      },
      update = function update(scroller: LockedHTMLDivElement): void {
        const max = scroller.scrollHeight - scroller.clientHeight;
        if (max <= 1) {
          hide();
          return;
        }
        publish(scroller, max);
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
          { current } = metrics;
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
          { current } = metrics;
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
        let frame = 0;
        const runUpdate = function runUpdate(): void {
            update(scroller);
          },
          schedule = function schedule(): void {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(runUpdate);
          },
          observer = createResizeObserver(schedule),
          header = scroller.querySelector("thead");
        runUpdate();
        scroller.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        observer?.observe(domTypeGuards.requireElement(scroller));
        if (header) {
          observer?.observe(header);
        }
        return (): void => {
          cancelAnimationFrame(frame);
          observer?.disconnect();
          scroller.removeEventListener("scroll", schedule);
          window.removeEventListener("resize", schedule);
        };
      },
      state = (): ScrollState => scroll();

    createEffect(
      () => scrollSubscriptionStateFor(properties),
      (subscription): (() => void) | undefined => {
        if (!subscription.scroller) {
          return undefined;
        }
        return subscribe(subscription.scroller);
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
