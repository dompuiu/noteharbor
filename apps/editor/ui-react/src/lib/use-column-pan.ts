import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import tableColumnPanModule from "./table-column-pan";
import useDependencyVersion from "./use-dependency-version";

interface ColumnPanState {
  active: boolean;
  pointerId: number;
  startScrollLeft: number;
  startX: number;
}

interface UseColumnPanOptions {
  measureDeps?: readonly unknown[];
  onPanEnd?: () => void;
  scrollRef: RefObject<HTMLDivElement | null>;
}

// The Table screen hides the horizontal scrollbar and reaches off-screen
// Columns by dragging the table or pressing the arrow keys. The gesture and
// Its geometry are the same on every screen that paints the table, so they
// Live here instead of being copied into each one.
//
// `measureDeps` names the values that change the rendered column widths (the
// Table's measured width, the visible columns, the scrollbar gutter); the hook
// Re-checks whether the columns overflow whenever one of them changes.
const {
    COLUMN_PAN_THRESHOLD_PX,
    clampColumnScrollLeft,
    columnPanScrollLeft,
    isColumnPanShadowVisible,
    isColumnPanTarget,
  } = tableColumnPanModule,
  useColumnPan = function useColumnPan({
    measureDeps = [],
    onPanEnd,
    scrollRef,
  }: UseColumnPanOptions) {
    const columnPanRef = useRef<ColumnPanState | undefined>(undefined),
      suppressColumnPanClickRef = useRef<boolean>(false),
      measureVersion = useDependencyVersion(measureDeps),
      [columnPanAvailable, setColumnPanAvailable] = useState<boolean>(false),
      // Returns the table scroller when the columns actually overflow, so
      // Panning is a no-op on a wide window.
      columnScroller = function columnScroller(): HTMLDivElement | undefined {
        const scroller = scrollRef.current;

        if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 1) {
          return undefined;
        }

        return scroller;
      },
      // The pinned blocks' edge shadows and the pan's grabbing cursor are painted
      // On the scroller itself (see .is-scrolled-x, .is-scrolled-end and
      // .is-panning in the table stylesheets). `is-scrolled-x` marks content
      // Hidden under the left pin; `is-scrolled-end` marks the far edge, where the
      // Right pin has no content left to cover. `is-overflowing` lets the right
      // Pin's shadow stay off when the columns fit and nothing scrolls under it.
      // They are pure scroll and gesture state, so writing the class directly
      // Keeps a pan from rebuilding the note rows or the header. They are also
      // Kept in sync from the scroller's scroll event, because a scroll can arrive
      // From a wheel, a trackpad or a keyboard pan without passing through here.
      syncColumnScroll = function syncColumnScroll(
        scroller: HTMLDivElement | undefined,
      ): boolean {
        if (!scroller) {
          return false;
        }

        const { scrollLeft } = scroller,
          maxScrollLeft = Math.max(
            0,
            scroller.scrollWidth - scroller.clientWidth,
          ),
          overflow = maxScrollLeft > 1;

        scroller.classList.toggle("is-overflowing", overflow);
        scroller.classList.toggle(
          "is-scrolled-x",
          isColumnPanShadowVisible(scrollLeft),
        );
        scroller.classList.toggle(
          "is-scrolled-end",
          overflow && scrollLeft >= maxScrollLeft - 1,
        );

        return overflow;
      },
      scrollColumnsTo = function scrollColumnsTo(
        scroller: HTMLDivElement,
        left: number,
      ): void {
        // Chromium animates the pan; `jsdom` (tests) has no scrollTo, so fall back
        // To a direct assignment there.
        if (typeof scroller.scrollTo === "function") {
          scroller.scrollTo({ behavior: "smooth", left });
          return;
        }

        scroller.scrollLeft = left;
        syncColumnScroll(scroller);
      },
      panColumnsBy = function panColumnsBy(delta: number): boolean {
        const scroller = columnScroller();

        if (!scroller) {
          return false;
        }

        scrollColumnsTo(
          scroller,
          clampColumnScrollLeft(
            scroller.scrollLeft,
            delta,
            scroller.scrollWidth - scroller.clientWidth,
          ),
        );
        return true;
      },
      panColumnsToEdge = function panColumnsToEdge(forward: boolean): boolean {
        const scroller = columnScroller();

        if (!scroller) {
          return false;
        }

        let value;
        if (forward) {
          value = scroller.scrollWidth;
        } else {
          value = 0;
        }
        scrollColumnsTo(scroller, value);
        return true;
      },
      resetColumnScroll = function resetColumnScroll(): void {
        const scroller = scrollRef.current;

        if (!scroller) {
          return;
        }

        scroller.scrollLeft = 0;
        syncColumnScroll(scroller);
      },
      handleColumnPanPointerDown = function handleColumnPanPointerDown(
        event: ReactPointerEvent<HTMLDivElement>,
      ): void {
        // Clear first so a missed pointerup cannot leave a stale pending pan
        // That would suppress focus on a later, unrelated press.
        columnPanRef.current = undefined;
        const scroller = columnScroller();

        if (
          event.button !== 0 ||
          event.pointerType === "touch" ||
          !scroller ||
          !isColumnPanTarget(event.target)
        ) {
          return;
        }

        columnPanRef.current = {
          active: false,
          pointerId: event.pointerId,
          startScrollLeft: scroller.scrollLeft,
          startX: event.clientX,
        };
      },
      handleColumnPanMouseDown = function handleColumnPanMouseDown(
        event: ReactMouseEvent<HTMLDivElement>,
      ): void {
        // Pointerdown fires before mousedown and already armed the pan, so a
        // Press that can start a pan must stay focus-neutral: cancelling the
        // Press's default focus action keeps the active row's DOM focus, focus
        // Memory, and highlight intact. The follow-up click is unaffected, so
        // Ordinary clicks still fire; a completed pan swallows its own click.
        if (columnPanRef.current) {
          event.preventDefault();
        }
      },
      startColumnPan = function startColumnPan(
        scroller: HTMLDivElement,
        pan: ColumnPanState,
        deltaX: number,
      ): boolean {
        if (pan.active) {
          return true;
        }

        if (Math.abs(deltaX) < COLUMN_PAN_THRESHOLD_PX) {
          return false;
        }

        pan.active = true;
        scroller.classList.add("is-panning");

        if (typeof scroller.setPointerCapture === "function") {
          scroller.setPointerCapture(pan.pointerId);
        }

        getSelection()?.removeAllRanges();
        return true;
      },
      handleColumnPanPointerMove = function handleColumnPanPointerMove(
        event: ReactPointerEvent<HTMLDivElement>,
      ): void {
        const pan = columnPanRef.current,
          scroller = scrollRef.current,
          deltaX = event.clientX - (pan?.startX ?? 0);

        if (!pan || !scroller || event.pointerId !== pan.pointerId) {
          return;
        }

        if (!startColumnPan(scroller, pan, deltaX)) {
          return;
        }

        event.preventDefault();
        scroller.scrollLeft = columnPanScrollLeft({
          clientX: event.clientX,
          max: scroller.scrollWidth - scroller.clientWidth,
          startScrollLeft: pan.startScrollLeft,
          startX: pan.startX,
        });
        syncColumnScroll(scroller);
      },
      handleColumnPanPointerEnd = function handleColumnPanPointerEnd(
        event?: ReactPointerEvent<HTMLDivElement>,
      ): void {
        const pan = columnPanRef.current;

        if (
          !pan ||
          (event?.pointerId != undefined && event.pointerId !== pan.pointerId)
        ) {
          return;
        }

        if (pan.active) {
          // The drag finishes with a click on whatever was under the pointer;
          // Swallow that one click so a pan ending on a row does not open the
          // Note. The timer clears the flag if no click follows.
          suppressColumnPanClickRef.current = true;
          setTimeout(() => {
            suppressColumnPanClickRef.current = false;
          }, 0);
        }

        columnPanRef.current = undefined;
        // A pan captures the pointer to the scroller, so the row's mouseup may
        // Never run. Let the screen reset any press flag it keeps.
        onPanEnd?.();
        scrollRef.current?.classList.remove("is-panning");
      },
      handleColumnPanClickCapture = function handleColumnPanClickCapture(
        event: ReactMouseEvent<HTMLDivElement>,
      ): void {
        if (!suppressColumnPanClickRef.current) {
          return;
        }

        suppressColumnPanClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      };

    // A window switch mid-pan never delivers pointerup to the scroller, and the
    // Capture can outlive the gesture. End the pan on blur so the grabbing
    // Cursor and the suppressed text selection cannot stick. The handler only
    // Touches refs, so the first render's copy stays correct.
    {
      const endPanOnBlur = useEffectEvent(() => {
        if (columnPanRef.current) {
          handleColumnPanPointerEnd();
        }
      });

      useEffect(() => {
        window.addEventListener("blur", endPanOnBlur);
        return () => window.removeEventListener("blur", endPanOnBlur);
      }, []);
    }

    // The scroller's content width is the sum of the rendered <col> widths, so
    // The columns only need re-checking when those widths change (a resize, a
    // Column toggle, or the scrollbar's gutter) or when the scroller remounts
    // With the rows. `syncColumnScroll` returns the same overflow fact the pan
    // Gesture reads, and paints the pins' state before the first scroll (the
    // Initial paint shows content under the right pin).
    useLayoutEffect(() => {
      const scroller = scrollRef.current;

      if (!scroller) {
        return;
      }

      {
        const overflows = syncColumnScroll(scroller);

        setColumnPanAvailable((current) => {
          if (current === overflows) {
            return current;
          }
          return overflows;
        });
      }
      // `measureDeps` is the caller's list of width-changing values.
    }, [scrollRef, measureVersion]);

    return {
      columnPanAvailable,
      handleColumnPanClickCapture,
      handleColumnPanMouseDown,
      handleColumnPanPointerDown,
      handleColumnPanPointerEnd,
      handleColumnPanPointerMove,
      panColumnsBy,
      panColumnsToEdge,
      resetColumnScroll,
      scrollHandlers: {
        onClickCapture: handleColumnPanClickCapture,
        onLostPointerCapture: handleColumnPanPointerEnd,
        onMouseDown: handleColumnPanMouseDown,
        onPointerCancel: handleColumnPanPointerEnd,
        onPointerDown: handleColumnPanPointerDown,
        onPointerMove: handleColumnPanPointerMove,
        onPointerUp: handleColumnPanPointerEnd,
      },
      syncColumnScroll,
    };
  };

export default useColumnPan;
