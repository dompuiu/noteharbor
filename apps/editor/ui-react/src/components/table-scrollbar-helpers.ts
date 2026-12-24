import type { Dispatch, SetStateAction } from "react";
import PERCENT_SCALE from "../lib/percent";
import domTypeGuards from "../lib/dom-guards";

const SCROLLBAR_BOTTOM_GAP = 4,
  MIN_SCROLLBAR_TRACK_HEIGHT = 40,
  MIN_SCROLLBAR_THUMB_HEIGHT = 24,
  hiddenScroll = {
    bottom: SCROLLBAR_BOTTOM_GAP,
    thumbHeight: 0,
    thumbTop: 0,
    top: 0,
    valueNow: 0,
    visible: false,
  },
  resetScrollMetrics = function resetScrollMetrics({
    metricsRef,
    setScroll,
  }: ScrollbarContext): void {
    Reflect.set(metricsRef, "current", { max: 0, range: 0, thumbHeight: 0 });
    setScroll((current) => {
      if (current.visible) {
        return { ...current, visible: false };
      }
      return current;
    });
  },
  applyScrollState = function applyScrollState(
    setScroll: Dispatch<SetStateAction<TableScrollState>>,
    next: TableScrollState,
  ): void {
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
  },
  measureTrack = function measureTrack(
    scroller: LockedHTMLDivElement,
  ): ScrollTrackMetrics {
    const headerHeight = scroller.querySelector("thead")?.offsetHeight ?? 0,
      // Both native scrollbars are hidden, so the custom track runs to the
      // Bottom edge instead of stopping above a bar.
      bottom = SCROLLBAR_BOTTOM_GAP,
      top = headerHeight + bottom,
      trackHeight = Math.max(0, scroller.clientHeight - top - bottom),
      thumbHeight = Math.max(
        MIN_SCROLLBAR_THUMB_HEIGHT,
        Math.min(
          trackHeight,
          (scroller.clientHeight / scroller.scrollHeight) * trackHeight,
        ),
      ),
      range = Math.max(1, trackHeight - thumbHeight);
    return { bottom, range, thumbHeight, top, trackHeight };
  },
  scrollRatio = function scrollRatio(
    scroller: LockedHTMLDivElement,
    max: number,
  ): number {
    const ratio = Math.min(1, Math.max(0, scroller.scrollTop / max));
    return ratio;
  },
  publishScrollMetrics = function publishScrollMetrics(
    context: ScrollbarContext,
    max: number,
    metrics: ScrollTrackMetrics,
  ): void {
    Reflect.set(context.metricsRef, "current", {
      max,
      range: metrics.range,
      thumbHeight: metrics.thumbHeight,
    });
  },
  publishScrollState = function publishScrollState(
    setScroll: Dispatch<SetStateAction<TableScrollState>>,
    metrics: ScrollTrackMetrics,
    ratio: number,
  ): void {
    applyScrollState(setScroll, {
      bottom: metrics.bottom,
      thumbHeight: metrics.thumbHeight,
      thumbTop: ratio * metrics.range,
      top: metrics.top,
      valueNow: Math.round(ratio * PERCENT_SCALE),
      visible: true,
    });
  },
  updateTrackScroll = function updateTrackScroll(
    scroller: LockedHTMLDivElement,
    max: number,
    context: ScrollbarContext,
  ): void {
    const metrics = measureTrack(scroller);
    if (metrics.trackHeight <= MIN_SCROLLBAR_TRACK_HEIGHT) {
      resetScrollMetrics(context);
      return;
    }
    {
      const ratio = scrollRatio(scroller, max);
      publishScrollMetrics(context, max, metrics);
      publishScrollState(context.setScroll, metrics, ratio);
    }
  },
  updateScrollbar = function updateScrollbar(
    scroller: LockedHTMLDivElement,
    context: ScrollbarContext,
  ): void {
    const max = scroller.scrollHeight - scroller.clientHeight;

    if (max <= 1) {
      resetScrollMetrics(context);
      return;
    }

    updateTrackScroll(scroller, max, context);
  },
  observeScroller = function observeScroller(
    scroller: LockedHTMLDivElement,
    callback: ResizeObserverCallback,
  ): () => void {
    const observer = new ResizeObserver(callback),
      header = scroller.querySelector("thead");
    observer.observe(domTypeGuards.requireElement(scroller));

    if (header) {
      observer.observe(header);
    }

    return () => {
      observer.disconnect();
    };
  },
  listenForScrollUpdates = function listenForScrollUpdates(
    scroller: LockedHTMLDivElement,
    scheduleUpdate: () => void,
  ): () => void {
    scroller.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    const disconnectObserver = observeScroller(scroller, scheduleUpdate);
    return () => {
      disconnectObserver();
      scroller.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  },
  subscribeScrollbar = function subscribeScrollbar(
    scroller: LockedHTMLDivElement,
    context: ScrollbarContext,
  ): () => void {
    let frameId = 0;
    updateScrollbar(scroller, context);
    const update = function update(): void {
        updateScrollbar(scroller, context);
      },
      scheduleUpdate = function scheduleUpdate(): void {
        cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(update);
      },
      stopListening = listenForScrollUpdates(scroller, scheduleUpdate);
    return () => {
      cancelAnimationFrame(frameId);
      stopListening();
    };
  },
  preventAndStop = function preventAndStop(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
    event.stopPropagation();
  },
  doesHandleThumbArrowKey = function doesHandleThumbArrowKey(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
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
  doesHandleThumbPageKey = function doesHandleThumbPageKey(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
    onPage: ((direction: number) => void) | undefined,
  ): boolean {
    if (event.key === "PageDown") {
      preventAndStop(event);
      // Stop the key from reaching the table's global handler, which would
      // Page a second time.
      onPage?.(1);
      return true;
    }

    if (event.key === "PageUp") {
      preventAndStop(event);
      onPage?.(-1);
      return true;
    }

    return false;
  },
  doesHandleThumbEdgeKey = function doesHandleThumbEdgeKey(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
    { onFirstRow, onLastRow }: ThumbEdgeCallbacks,
  ): boolean {
    if (event.key === "Home") {
      preventAndStop(event);
      onFirstRow?.();
      return true;
    }

    if (event.key === "End") {
      preventAndStop(event);
      onLastRow?.();
      return true;
    }

    return false;
  },
  tableScrollbarHelpersModule = {
    doesHandleThumbArrowKey,
    doesHandleThumbEdgeKey,
    doesHandleThumbPageKey,
    hiddenScroll,
    subscribeScrollbar,
  };

interface ScrollTrackMetrics {
  readonly bottom: number;
  readonly range: number;
  readonly thumbHeight: number;
  readonly top: number;
  readonly trackHeight: number;
}

interface TableScrollState {
  readonly bottom: number;
  readonly thumbHeight: number;
  readonly thumbTop: number;
  readonly top: number;
  readonly valueNow: number;
  readonly visible: boolean;
}

interface ScrollbarContext {
  readonly metricsRef: LockedReferenceObject<{
    readonly max: number;
    readonly range: number;
    readonly thumbHeight: number;
  }>;
  readonly setScroll: Dispatch<SetStateAction<TableScrollState>>;
}

interface ThumbEdgeCallbacks {
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
}

export default tableScrollbarHelpersModule;
