import { useEffect, useRef, useState } from "react";
import tableScrollbarHelpersModule from "./table-scrollbar-helpers";

interface ThumbDragState {
  readonly startScrollTop: number;
  readonly startY: number;
}

interface ScrollMetrics {
  readonly max: number;
  readonly range: number;
  readonly thumbHeight: number;
}

interface TableScrollState {
  readonly bottom: number;
  readonly thumbHeight: number;
  readonly thumbTop: number;
  readonly top: number;
  readonly valueNow: number;
  readonly visible: boolean;
}

interface ScrollbarState {
  readonly metricsReference: LockedReferenceObject<ScrollMetrics>;
  readonly scroll: TableScrollState;
  readonly thumbDragReference: LockedReferenceObject<
    ThumbDragState | undefined
  >;
}

interface ScrollbarOptions {
  readonly loading: boolean;
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
  readonly onPage?: (direction: number) => void;
  readonly rowCount: number;
  readonly rowHeight: number;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface ScrollbarHandlers {
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onPointerCancel: () => void;
  readonly onPointerDown: (
    event: LockedReactPointerEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onPointerMove: (
    event: LockedReactPointerEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onPointerUp: () => void;
  readonly onTrackPointerDown: (
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
}

interface ScrollbarHandlerOptions {
  readonly options: ScrollbarOptions;
  readonly state: ScrollbarState;
}

type ThumbPointerEvent = LockedReactPointerEvent<LockedHTMLButtonElement>;
type ThumbKeyEvent = LockedReactKeyboardEvent<LockedHTMLButtonElement>;
type TrackPointerEvent = LockedReactPointerEvent<LockedHTMLDivElement>;

const {
    doesHandleThumbArrowKey,
    doesHandleThumbEdgeKey,
    doesHandleThumbPageKey,
    hiddenScroll,
    subscribeScrollbar,
  } = tableScrollbarHelpersModule,
  emptyMetrics: Readonly<ScrollMetrics> = { max: 0, range: 0, thumbHeight: 0 },
  useScrollbarState = function useScrollbarState(
    properties: ScrollbarOptions,
  ): ScrollbarState {
    const { loading, rowCount, scrollRef } = properties,
      [scroll, setScroll] = useState<TableScrollState>(hiddenScroll),
      metricsReference = useRef<ScrollMetrics>(emptyMetrics),
      thumbDragReference = useRef<ThumbDragState | undefined>(undefined);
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
    return { metricsReference, scroll, thumbDragReference };
  },
  createThumbPointerEndHandler = function createThumbPointerEndHandler(
    state: ScrollbarState,
  ): () => void {
    return function handleThumbPointerEnd(): void {
      Reflect.set(state.thumbDragReference, "current", undefined);
    };
  },
  createThumbPointerDownHandler = function createThumbPointerDownHandler(
    options: ScrollbarOptions,
    state: ScrollbarState,
  ): (event: ThumbPointerEvent) => void {
    return function handleThumbPointerDown(event: ThumbPointerEvent): void {
      event.preventDefault();
      event.stopPropagation();
      const scroller = options.scrollRef.current;
      if (!scroller) {
        return;
      }
      Reflect.set(state.thumbDragReference, "current", {
        startScrollTop: scroller.scrollTop,
        startY: event.clientY,
      });
      event.currentTarget.setPointerCapture(event.pointerId);
    };
  },
  createThumbPointerMoveHandler = function createThumbPointerMoveHandler(
    options: ScrollbarOptions,
    state: ScrollbarState,
  ): (event: ThumbPointerEvent) => void {
    return function handleThumbPointerMove(event: ThumbPointerEvent): void {
      const drag = state.thumbDragReference.current,
        scroller = options.scrollRef.current,
        metrics = state.metricsReference.current;
      if (!drag || !scroller || metrics.max <= 0 || metrics.range <= 0) {
        return;
      }
      Reflect.set(
        scroller,
        "scrollTop",
        drag.startScrollTop +
          ((event.clientY - drag.startY) * metrics.max) / metrics.range,
      );
    };
  },
  trackPointerRatio = function trackPointerRatio(
    event: TrackPointerEvent,
    metrics: ScrollMetrics,
  ): number {
    const trackBounds = event.currentTarget.getBoundingClientRect(),
      ratio = Math.min(
        1,
        Math.max(
          0,
          (event.clientY - trackBounds.top - metrics.thumbHeight / 2) /
            metrics.range,
        ),
      );
    return ratio;
  },
  createTrackPointerDownHandler = function createTrackPointerDownHandler(
    options: ScrollbarOptions,
    state: ScrollbarState,
  ): (event: TrackPointerEvent) => void {
    return function handleTrackPointerDown(event: TrackPointerEvent): void {
      if (event.target !== event.currentTarget) {
        return;
      }
      const scroller = options.scrollRef.current,
        metrics = state.metricsReference.current;
      if (!scroller || metrics.max <= 0 || metrics.range <= 0) {
        return;
      }
      Reflect.set(
        scroller,
        "scrollTop",
        trackPointerRatio(event, metrics) * metrics.max,
      );
    };
  },
  createThumbKeyDownHandler = function createThumbKeyDownHandler(
    options: ScrollbarOptions,
  ): (event: ThumbKeyEvent) => void {
    return function handleThumbKeyDown(event: ThumbKeyEvent): void {
      const scroller = options.scrollRef.current;
      if (
        !scroller ||
        doesHandleThumbArrowKey(event, scroller, options.rowHeight) ||
        doesHandleThumbPageKey(event, options.onPage)
      ) {
        return;
      }
      doesHandleThumbEdgeKey(event, {
        onFirstRow: options.onFirstRow,
        onLastRow: options.onLastRow,
      });
    };
  },
  createScrollbarHandlers = function createScrollbarHandlers(
    properties: ScrollbarHandlerOptions,
  ): ScrollbarHandlers {
    const { options, state } = properties,
      pointerEnd = createThumbPointerEndHandler(state);
    return {
      onKeyDown: createThumbKeyDownHandler(options),
      onPointerCancel: pointerEnd,
      onPointerDown: createThumbPointerDownHandler(options, state),
      onPointerMove: createThumbPointerMoveHandler(options, state),
      onPointerUp: pointerEnd,
      onTrackPointerDown: createTrackPointerDownHandler(options, state),
    };
  },
  tableScrollbarStateModule = {
    createScrollbarHandlers,
    useScrollbarState,
  };

export default tableScrollbarStateModule;
