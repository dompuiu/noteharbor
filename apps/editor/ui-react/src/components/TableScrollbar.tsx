import { useEffect, useRef, useState } from "react";
import { PERCENT_SCALE } from "../lib/percent";
import type { RefObject } from "react";

let SCROLLBAR_BOTTOM_GAP = 4,
  MIN_SCROLLBAR_TRACK_HEIGHT = 40,
  MIN_SCROLLBAR_THUMB_HEIGHT = 24,
  hiddenScroll = {
    bottom: SCROLLBAR_BOTTOM_GAP,
    thumbHeight: 0,
    thumbTop: 0,
    top: 0,
    valueNow: 0,
    visible: false,
  };

export const TableScrollbar = function TableScrollbar({
  ariaControls,
  loading,
  onFirstRow,
  onLastRow,
  onPage,
  onVisibleChange,
  rowCount,
  rowHeight,
  scrollRef,
}: TableScrollbarProps) {
  const [scroll, setScroll] = useState(hiddenScroll),
    metricsRef = useRef({ max: 0, range: 0, thumbHeight: 0 }),
    thumbDragRef = useRef<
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

    let frameId = 0;

    {
      const update = () => {
          const max = scroller.scrollHeight - scroller.clientHeight;

          if (max <= 1) {
            metricsRef.current = { max: 0, range: 0, thumbHeight: 0 };
            setScroll((current) => {
              if (current.visible) {
                return { ...current, visible: false };
              }
              return current;
            });
            return;
          }

          {
            const headerHeight =
                scroller.querySelector("thead")?.offsetHeight ?? 0,
              // Both native scrollbars are hidden, so the custom track runs to the
              // Bottom edge instead of stopping above a bar.
              bottom = SCROLLBAR_BOTTOM_GAP,
              top = headerHeight + bottom,
              trackHeight = Math.max(0, scroller.clientHeight - top - bottom);

            if (trackHeight <= MIN_SCROLLBAR_TRACK_HEIGHT) {
              metricsRef.current = { max: 0, range: 0, thumbHeight: 0 };
              setScroll((current) => {
                if (current.visible) {
                  return { ...current, visible: false };
                }
                return current;
              });
              return;
            }

            {
              const thumbHeight = Math.max(
                  MIN_SCROLLBAR_THUMB_HEIGHT,
                  Math.min(
                    trackHeight,
                    (scroller.clientHeight / scroller.scrollHeight) *
                      trackHeight,
                  ),
                ),
                range = Math.max(1, trackHeight - thumbHeight),
                ratio = Math.min(1, Math.max(0, scroller.scrollTop / max));
              metricsRef.current = { max, range, thumbHeight };

              {
                const next = {
                  bottom,
                  thumbHeight,
                  thumbTop: ratio * range,
                  top,
                  valueNow: Math.round(ratio * PERCENT_SCALE),
                  visible: true,
                };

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
            }
          }
        },
        scheduleUpdate = () => {
          cancelAnimationFrame(frameId);
          frameId = requestAnimationFrame(update);
        };

      update();
      scroller.addEventListener("scroll", scheduleUpdate, { passive: true });
      window.addEventListener("resize", scheduleUpdate);

      {
        const observer = new ResizeObserver(scheduleUpdate);
        observer.observe(scroller);

        {
          const header = scroller.querySelector("thead");

          if (header) {
            observer.observe(header);
          }
        }

        return () => {
          cancelAnimationFrame(frameId);
          observer.disconnect();
          scroller.removeEventListener("scroll", scheduleUpdate);
          window.removeEventListener("resize", scheduleUpdate);
        };
      }
    }
  }, [loading, rowCount, scrollRef]);

  {
    const { visible } = scroll;

    useEffect(() => {
      onVisibleChange(visible);
    }, [onVisibleChange, visible]);

    let handleThumbPointerDown = function handleThumbPointerDown(
        event: React.PointerEvent<HTMLButtonElement>,
      ) {
        event.preventDefault();
        event.stopPropagation();

        const scroller = scrollRef.current;

        if (!scroller) {
          return;
        }

        thumbDragRef.current = {
          startScrollTop: scroller.scrollTop,
          startY: event.clientY,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      handleThumbPointerMove = function handleThumbPointerMove(
        event: React.PointerEvent<HTMLButtonElement>,
      ) {
        const drag = thumbDragRef.current,
          scroller = scrollRef.current,
          metrics = metricsRef.current;

        if (!drag || !scroller || metrics.max <= 0 || metrics.range <= 0) {
          return;
        }

        scroller.scrollTop =
          drag.startScrollTop +
          ((event.clientY - drag.startY) * metrics.max) / metrics.range;
      },
      handleThumbPointerEnd = function handleThumbPointerEnd() {
        thumbDragRef.current = undefined;
      },
      handleTrackPointerDown = function handleTrackPointerDown(
        event: React.PointerEvent<HTMLDivElement>,
      ) {
        if (event.target !== event.currentTarget) {
          return;
        }

        const scroller = scrollRef.current,
          metrics = metricsRef.current;

        if (!scroller || metrics.max <= 0 || metrics.range <= 0) {
          return;
        }

        {
          const trackBounds = event.currentTarget.getBoundingClientRect(),
            ratio = Math.min(
              1,
              Math.max(
                0,
                (event.clientY - trackBounds.top - metrics.thumbHeight / 2) /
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

        if (event.key === "ArrowDown") {
          event.preventDefault();
          scroller.scrollTop += rowHeight;
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          scroller.scrollTop -= rowHeight;
        } else if (event.key === "PageDown") {
          event.preventDefault();
          // Stop the key from reaching the table's global handler, which would
          // Page a second time.
          event.stopPropagation();
          onPage?.(1);
        } else if (event.key === "PageUp") {
          event.preventDefault();
          event.stopPropagation();
          onPage?.(-1);
        } else if (event.key === "Home") {
          event.preventDefault();
          event.stopPropagation();
          onFirstRow?.();
        } else if (event.key === "End") {
          event.preventDefault();
          event.stopPropagation();
          onLastRow?.();
        }
      };

    if (!visible) {
      return undefined;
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
};

// The vertical scrollbar is custom-drawn so its track spans only the rows
// Area below the sticky header (a native scrollbar would always run the full
// Height of the scroll container, header included). It owns its metrics and
// Thumb drag, so a scroll tick updates this component alone; the table only
// Hears about a visibility change, which changes the gutter width.
interface TableScrollbarProps {
  ariaControls: string;
  loading: boolean;
  onFirstRow?: () => void;
  onLastRow?: () => void;
  onPage?: (direction: number) => void;
  onVisibleChange: (visible: boolean) => void;
  rowCount: number;
  rowHeight: number;
  scrollRef: RefObject<HTMLDivElement | null>;
}
