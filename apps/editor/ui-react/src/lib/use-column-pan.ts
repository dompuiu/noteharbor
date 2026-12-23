import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import tableColumnPanModule from "./table-column-pan";
import useDependencyVersion from "./use-dependency-version";

interface ColumnPanState {
  readonly active: boolean;
  readonly pointerId: number;
  readonly startScrollLeft: number;
  readonly startX: number;
}

interface UseColumnPanOptions {
  readonly measureDeps?: readonly unknown[];
  readonly onPanEnd?: () => void;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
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
  isSyncColumnScroll = function isSyncColumnScroll(
    scroller: LockedHTMLDivElement | undefined,
  ): boolean {
    if (!scroller) {
      return false;
    }

    const { scrollLeft } = scroller,
      maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth),
      isOverflow = maxScrollLeft > 1;

    scroller.classList.toggle("is-overflowing", isOverflow);
    scroller.classList.toggle(
      "is-scrolled-x",
      isColumnPanShadowVisible(scrollLeft),
    );
    scroller.classList.toggle(
      "is-scrolled-end",
      isOverflow && scrollLeft >= maxScrollLeft - 1,
    );

    return isOverflow;
  },
  useColumnPan = function useColumnPan({
    measureDeps: measureDependencies = [],
    onPanEnd,
    scrollRef,
  }: UseColumnPanOptions): {
    columnPanAvailable: boolean;
    handleColumnPanClickCapture: (
      event: LockedReactMouseEvent<LockedHTMLDivElement>,
    ) => void;
    handleColumnPanMouseDown: (
      event: LockedReactMouseEvent<LockedHTMLDivElement>,
    ) => void;
    handleColumnPanPointerDown: (
      event: LockedReactPointerEvent<LockedHTMLDivElement>,
    ) => void;
    handleColumnPanPointerEnd: (
      event?: LockedReactPointerEvent<LockedHTMLDivElement>,
    ) => void;
    handleColumnPanPointerMove: (
      event: LockedReactPointerEvent<LockedHTMLDivElement>,
    ) => void;
    panColumnsBy: (delta: number) => boolean;
    panColumnsToEdge: (isForward: boolean) => boolean;
    resetColumnScroll: () => void;
    scrollHandlers: {
      onClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      onLostPointerCapture: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      onMouseDown: (event: LockedReactMouseEvent<LockedHTMLDivElement>) => void;
      onPointerCancel: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      onPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      onPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      onPointerUp: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
    };
    syncColumnScroll: (scroller: LockedHTMLDivElement | undefined) => boolean;
  } {
    const columnPanReference = useRef<ColumnPanState | undefined>(undefined),
      suppressColumnPanClickReference = useRef<boolean>(false),
      measureVersion = useDependencyVersion(measureDependencies),
      [columnPanAvailable, setColumnPanAvailable] = useState<boolean>(false),
      // Returns the table scroller when the columns actually overflow, so
      // Panning is a no-op on a wide window.
      columnScroller = function columnScroller():
        | LockedHTMLDivElement
        | undefined {
        const scroller = scrollRef.current;

        if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 1) {
          return undefined;
        }

        return scroller;
      },
      scrollColumnsTo = function scrollColumnsTo(
        scroller: LockedHTMLDivElement,
        left: number,
      ): void {
        // Chromium animates the pan; `jsdom` (tests) has no scrollTo, so fall back
        // To a direct assignment there.
        if (typeof scroller.scrollTo === "function") {
          scroller.scrollTo({ behavior: "smooth", left });
          return;
        }

        Reflect.set(scroller, "scrollLeft", left);
        isSyncColumnScroll(scroller);
      },
      doesPanColumnsBy = function doesPanColumnsBy(delta: number): boolean {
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
      doesPanColumnsToEdge = function doesPanColumnsToEdge(
        isForward: boolean,
      ): boolean {
        const scroller = columnScroller();

        if (!scroller) {
          return false;
        }

        let value = 0;
        if (isForward) {
          value = scroller.scrollWidth;
        }
        scrollColumnsTo(scroller, value);
        return true;
      },
      resetColumnScroll = function resetColumnScroll(): void {
        const scroller = scrollRef.current;

        if (!scroller) {
          return;
        }

        Reflect.set(scroller, "scrollLeft", 0);
        isSyncColumnScroll(scroller);
      },
      handleColumnPanPointerDown = function handleColumnPanPointerDown(
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ): void {
        // Clear first so a missed pointerup cannot leave a stale pending pan
        // That would suppress focus on a later, unrelated press.
        columnPanReference.current = undefined;
        const scroller = columnScroller();

        if (
          event.button !== 0 ||
          event.pointerType === "touch" ||
          !scroller ||
          !isColumnPanTarget(event.target)
        ) {
          return;
        }

        columnPanReference.current = {
          active: false,
          pointerId: event.pointerId,
          startScrollLeft: scroller.scrollLeft,
          startX: event.clientX,
        };
      },
      handleColumnPanMouseDown = function handleColumnPanMouseDown(
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ): void {
        // Pointerdown fires before mousedown and already armed the pan, so a
        // Press that can start a pan must stay focus-neutral: cancelling the
        // Press's default focus action keeps the active row's DOM focus, focus
        // Memory, and highlight intact. The follow-up click is unaffected, so
        // Ordinary clicks still fire; a completed pan swallows its own click.
        if (columnPanReference.current) {
          event.preventDefault();
        }
      },
      doesStartColumnPan = function doesStartColumnPan(
        scroller: LockedHTMLDivElement,
        pan: ColumnPanState,
        deltaX: number,
      ): boolean {
        if (pan.active) {
          return true;
        }

        if (Math.abs(deltaX) < COLUMN_PAN_THRESHOLD_PX) {
          return false;
        }

        Reflect.set(pan, "active", true);
        scroller.classList.add("is-panning");

        if (typeof scroller.setPointerCapture === "function") {
          scroller.setPointerCapture(pan.pointerId);
        }

        getSelection()?.removeAllRanges();
        return true;
      },
      handleColumnPanPointerMove = function handleColumnPanPointerMove(
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ): void {
        const pan = columnPanReference.current,
          scroller = scrollRef.current,
          deltaX = event.clientX - (pan?.startX ?? 0);

        if (
          !pan ||
          !scroller ||
          event.pointerId !== pan.pointerId ||
          !doesStartColumnPan(scroller, pan, deltaX)
        ) {
          return;
        }

        event.preventDefault();
        Reflect.set(
          scroller,
          "scrollLeft",
          columnPanScrollLeft({
            clientX: event.clientX,
            max: scroller.scrollWidth - scroller.clientWidth,
            startScrollLeft: pan.startScrollLeft,
            startX: pan.startX,
          }),
        );
        isSyncColumnScroll(scroller);
      },
      handleColumnPanPointerEnd = function handleColumnPanPointerEnd(
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ): void {
        const pan = columnPanReference.current;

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
          suppressColumnPanClickReference.current = true;
          setTimeout(() => {
            suppressColumnPanClickReference.current = false;
          }, 0);
        }

        columnPanReference.current = undefined;
        // A pan captures the pointer to the scroller, so the row's mouseup may
        // Never run. Let the screen reset any press flag it keeps.
        onPanEnd?.();
        scrollRef.current?.classList.remove("is-panning");
      },
      handleColumnPanClickCapture = function handleColumnPanClickCapture(
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ): void {
        if (!suppressColumnPanClickReference.current) {
          return;
        }

        suppressColumnPanClickReference.current = false;
        event.preventDefault();
        event.stopPropagation();
      };

    // A window switch mid-pan never delivers pointerup to the scroller, and the
    // Capture can outlive the gesture. End the pan on blur so the grabbing
    // Cursor and the suppressed text selection cannot stick. The handler only
    // Touches refs, so the first render's copy stays correct.
    {
      const endPanOnBlur = useEffectEvent(() => {
        if (columnPanReference.current) {
          handleColumnPanPointerEnd();
        }
      });

      useEffect(() => {
        window.addEventListener("blur", endPanOnBlur);
        return (): void => {
          window.removeEventListener("blur", endPanOnBlur);
        };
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
        const isOverflows = isSyncColumnScroll(scroller);

        setColumnPanAvailable((current) => {
          if (current === isOverflows) {
            return current;
          }
          return isOverflows;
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
      panColumnsBy: doesPanColumnsBy,
      panColumnsToEdge: doesPanColumnsToEdge,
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
      syncColumnScroll: isSyncColumnScroll,
    };
  };

export default useColumnPan;
