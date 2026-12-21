import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import PERCENT_SCALE from "../lib/percent";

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
    metricsRef.current = { max: 0, range: 0, thumbHeight: 0 };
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
  updateTrackScroll = function updateTrackScroll(
    scroller: HTMLDivElement,
    max: number,
    context: ScrollbarContext,
  ): void {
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
      range = Math.max(1, trackHeight - thumbHeight),
      ratio = Math.min(1, Math.max(0, scroller.scrollTop / max));

    if (trackHeight <= MIN_SCROLLBAR_TRACK_HEIGHT) {
      resetScrollMetrics(context);
      return;
    }

    context.metricsRef.current = { max, range, thumbHeight };
    applyScrollState(context.setScroll, {
      bottom,
      thumbHeight,
      thumbTop: ratio * range,
      top,
      valueNow: Math.round(ratio * PERCENT_SCALE),
      visible: true,
    });
  },
  updateScrollbar = function updateScrollbar(
    scroller: HTMLDivElement,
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
    scroller: HTMLDivElement,
    callback: ResizeObserverCallback,
  ): () => void {
    const observer = new ResizeObserver(callback),
      header = scroller.querySelector("thead");
    observer.observe(scroller);

    if (header) {
      observer.observe(header);
    }

    return () => {
      observer.disconnect();
    };
  },
  subscribeScrollbar = function subscribeScrollbar(
    scroller: HTMLDivElement,
    context: ScrollbarContext,
  ): () => void {
    let frameId = 0;
    const update = function update(): void {
        updateScrollbar(scroller, context);
      },
      scheduleUpdate = function scheduleUpdate(): void {
        cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(update);
      };

    update();
    scroller.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    {
      const disconnectObserver = observeScroller(scroller, scheduleUpdate);

      return () => {
        cancelAnimationFrame(frameId);
        disconnectObserver();
        scroller.removeEventListener("scroll", scheduleUpdate);
        window.removeEventListener("resize", scheduleUpdate);
      };
    }
  },
  preventAndStop = function preventAndStop(
    event: React.KeyboardEvent<HTMLButtonElement>,
  ): void {
    event.preventDefault();
    event.stopPropagation();
  },
  doesHandleThumbArrowKey = function doesHandleThumbArrowKey(
    event: React.KeyboardEvent<HTMLButtonElement>,
    scroller: HTMLDivElement,
    rowHeight: number,
  ): boolean {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      scroller.scrollTop += rowHeight;
      return true;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      scroller.scrollTop -= rowHeight;
      return true;
    }

    return false;
  },
  doesHandleThumbPageKey = function doesHandleThumbPageKey(
    event: React.KeyboardEvent<HTMLButtonElement>,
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
    event: React.KeyboardEvent<HTMLButtonElement>,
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
  TableScrollbar = function TableScrollbar({
    ariaControls,
    loading,
    onFirstRow,
    onLastRow,
    onPage,
    onVisibleChange,
    rowCount,
    rowHeight,
    scrollRef,
  }: TableScrollbarProperties) {
    const [scroll, setScroll] = useState(hiddenScroll),
      metricsReference = useRef({ max: 0, range: 0, thumbHeight: 0 }),
      thumbDragReference = useRef<
        | {
            startScrollTop: number;
            startY: number;
          }
        | undefined
      >(undefined);

    useEffect(() => {
      const scroller = scrollRef.current;

      if (!scroller) {
        return;
      }

      return subscribeScrollbar(scroller, {
        metricsRef: metricsReference,
        setScroll,
      });
    }, [loading, rowCount, scrollRef]);

    {
      const { visible } = scroll;

      useEffect(() => {
        onVisibleChange(visible);
      }, [onVisibleChange, visible]);

      {
        const handleThumbPointerDown = function handleThumbPointerDown(
            event: React.PointerEvent<HTMLButtonElement>,
          ) {
            event.preventDefault();
            event.stopPropagation();

            const scroller = scrollRef.current;

            if (!scroller) {
              return;
            }

            thumbDragReference.current = {
              startScrollTop: scroller.scrollTop,
              startY: event.clientY,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          },
          handleThumbPointerMove = function handleThumbPointerMove(
            event: React.PointerEvent<HTMLButtonElement>,
          ) {
            const drag = thumbDragReference.current,
              scroller = scrollRef.current,
              metrics = metricsReference.current;

            if (!drag || !scroller || metrics.max <= 0 || metrics.range <= 0) {
              return;
            }

            scroller.scrollTop =
              drag.startScrollTop +
              ((event.clientY - drag.startY) * metrics.max) / metrics.range;
          },
          handleThumbPointerEnd = function handleThumbPointerEnd() {
            thumbDragReference.current = undefined;
          },
          handleTrackPointerDown = function handleTrackPointerDown(
            event: React.PointerEvent<HTMLDivElement>,
          ) {
            if (event.target !== event.currentTarget) {
              return;
            }

            const scroller = scrollRef.current,
              metrics = metricsReference.current;

            if (!scroller || metrics.max <= 0 || metrics.range <= 0) {
              return;
            }

            {
              const trackBounds = event.currentTarget.getBoundingClientRect(),
                ratio = Math.min(
                  1,
                  Math.max(
                    0,
                    (event.clientY -
                      trackBounds.top -
                      metrics.thumbHeight / 2) /
                      metrics.range,
                  ),
                );
              scroller.scrollTop = ratio * metrics.max;
            }
          },
          handleThumbKeyDown = function handleThumbKeyDown(
            event: React.KeyboardEvent<HTMLButtonElement>,
          ) {
            const scroller = scrollRef.current;

            if (!scroller) {
              return;
            }

            if (doesHandleThumbArrowKey(event, scroller, rowHeight)) {
              return;
            }

            if (doesHandleThumbPageKey(event, onPage)) {
              return;
            }

            doesHandleThumbEdgeKey(event, { onFirstRow, onLastRow });
          };

        if (!visible) {
          return;
        }

        return (
          <div
            className="table-vtrack"
            onPointerDown={handleTrackPointerDown}
            style={{ bottom: scroll.bottom, top: scroll.top }}
          >
            <button
              aria-label="Scroll notes table vertically"
              aria-orientation="vertical"
              aria-valuemax={100}
              aria-controls={ariaControls}
              aria-valuemin={0}
              aria-valuenow={scroll.valueNow}
              className="table-vthumb"
              onKeyDown={handleThumbKeyDown}
              onPointerCancel={handleThumbPointerEnd}
              onPointerDown={handleThumbPointerDown}
              onPointerMove={handleThumbPointerMove}
              onPointerUp={handleThumbPointerEnd}
              role="scrollbar"
              style={{
                height: scroll.thumbHeight,
                transform: `translateY(${scroll.thumbTop}px)`,
              }}
              type="button"
            />
          </div>
        );
      }
    }
  };

type TableScrollState = typeof hiddenScroll;

interface ScrollbarContext {
  metricsRef: RefObject<{
    max: number;
    range: number;
    thumbHeight: number;
  }>;
  setScroll: Dispatch<SetStateAction<TableScrollState>>;
}

interface ThumbEdgeCallbacks {
  onFirstRow?: () => void;
  onLastRow?: () => void;
}

// The vertical scrollbar is custom-drawn so its track spans only the rows
// Area below the sticky header (a native scrollbar would always run the full
// Height of the scroll container, header included). It owns its metrics and
// Thumb drag, so a scroll tick updates this component alone; the table only
// Hears about a visibility change, which changes the gutter width.
interface TableScrollbarProperties {
  ariaControls: string;
  loading: boolean;
  onFirstRow?: () => void;
  onLastRow?: () => void;
  onPage?: (direction: number) => void;
  onVisibleChange: (isVisible: boolean) => void;
  rowCount: number;
  rowHeight: number;
  scrollRef: RefObject<HTMLDivElement | null>;
}

export default TableScrollbar;
