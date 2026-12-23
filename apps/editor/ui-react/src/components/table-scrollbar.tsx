import { type JSX, useEffect, useRef, useState } from "react";
import tableScrollbarHelpersModule from "./table-scrollbar-helpers";

const {
    doesHandleThumbArrowKey,
    doesHandleThumbEdgeKey,
    doesHandleThumbPageKey,
    hiddenScroll,
    subscribeScrollbar,
  } = tableScrollbarHelpersModule,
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
  }: TableScrollbarProperties): JSX.Element | undefined {
    const [scroll, setScroll] = useState(hiddenScroll),
      metricsReference = useRef({ max: 0, range: 0, thumbHeight: 0 }),
      thumbDragReference = useRef<
        | {
            startScrollTop: number;
            startY: number;
          }
        | undefined
      >(undefined);

    useEffect((): (() => void) | undefined => {
      const scroller = scrollRef.current;

      if (!scroller) {
        return undefined;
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

      if (!visible) {
        return undefined;
      }

      {
        const handleThumbPointerDown = function handleThumbPointerDown(
            event: LockedReactPointerEvent<LockedHTMLButtonElement>,
          ): void {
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
            event: LockedReactPointerEvent<LockedHTMLButtonElement>,
          ): void {
            const drag = thumbDragReference.current,
              scroller = scrollRef.current,
              metrics = metricsReference.current;

            if (!drag || !scroller || metrics.max <= 0 || metrics.range <= 0) {
              return;
            }

            Reflect.set(
              scroller,
              "scrollTop",
              drag.startScrollTop +
                ((event.clientY - drag.startY) * metrics.max) / metrics.range,
            );
          },
          handleThumbPointerEnd = function handleThumbPointerEnd(): void {
            thumbDragReference.current = undefined;
          },
          handleTrackPointerDown = function handleTrackPointerDown(
            event: LockedReactPointerEvent<LockedHTMLDivElement>,
          ): void {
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
              Reflect.set(scroller, "scrollTop", ratio * metrics.max);
            }
          },
          handleThumbKeyDown = function handleThumbKeyDown(
            event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
          ): void {
            const scroller = scrollRef.current;

            if (
              !scroller ||
              doesHandleThumbArrowKey(event, scroller, rowHeight) ||
              doesHandleThumbPageKey(event, onPage)
            ) {
              return;
            }

            doesHandleThumbEdgeKey(event, { onFirstRow, onLastRow });
          };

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
// The vertical scrollbar is custom-drawn so its track spans only the rows
// Area below the sticky header (a native scrollbar would always run the full
// Height of the scroll container, header included). It owns its metrics and
// Thumb drag, so a scroll tick updates this component alone; the table only
// Hears about a visibility change, which changes the gutter width.
interface TableScrollbarProperties {
  readonly ariaControls: string;
  readonly loading: boolean;
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
  readonly onPage?: (direction: number) => void;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly rowCount: number;
  readonly rowHeight: number;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

export default TableScrollbar;
