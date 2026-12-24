import columnPanScrollModule from "./column-pan-scroll";
import tableColumnPanModule from "./table-column-pan";

interface ColumnPanState {
  readonly active: boolean;
  readonly pointerId: number;
  readonly startScrollLeft: number;
  readonly startX: number;
}

interface ColumnPanEventCore {
  readonly columnPanReference: LockedReferenceObject<
    ColumnPanState | undefined
  >;
  readonly suppressColumnPanClickReference: LockedReferenceObject<boolean>;
}

interface ColumnPanEventOptions {
  readonly onPanEnd?: () => void;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const { COLUMN_PAN_THRESHOLD_PX, columnPanScrollLeft, isColumnPanTarget } =
    tableColumnPanModule,
  { isSyncColumnScroll, resolveColumnScroller } = columnPanScrollModule,
  getColumnScroller = function getColumnScroller(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): LockedHTMLDivElement | undefined {
    return resolveColumnScroller(scrollReference.current);
  },
  armColumnPan = function armColumnPan(
    scroller: LockedHTMLDivElement,
    pan: ColumnPanState,
  ): void {
    Reflect.set(pan, "active", true);
    scroller.classList.add("is-panning");

    if (typeof scroller.setPointerCapture === "function") {
      scroller.setPointerCapture(pan.pointerId);
    }

    getSelection()?.removeAllRanges();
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

    armColumnPan(scroller, pan);
    return true;
  },
  applyColumnPanMove = function applyColumnPanMove(
    scroller: LockedHTMLDivElement,
    pan: Readonly<ColumnPanState>,
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ): void {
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
  canStartColumnPan = function canStartColumnPan(
    scroller: LockedHTMLDivElement | undefined,
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ): boolean {
    return (
      event.button === 0 &&
      event.pointerType !== "touch" &&
      scroller !== undefined &&
      isColumnPanTarget(event.target)
    );
  },
  columnPanPointerDown = function columnPanPointerDown(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    panReference: LockedReferenceObject<ColumnPanState | undefined>,
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ): void {
    Reflect.set(panReference, "current", undefined);

    const scroller = getColumnScroller(scrollReference);
    if (!canStartColumnPan(scroller, event) || !scroller) {
      return;
    }

    Reflect.set(panReference, "current", {
      active: false,
      pointerId: event.pointerId,
      startScrollLeft: scroller.scrollLeft,
      startX: event.clientX,
    });
  },
  columnPanMouseDown = function columnPanMouseDown(
    panReference: LockedReferenceObject<ColumnPanState | undefined>,
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ): void {
    if (panReference.current) {
      event.preventDefault();
    }
  },
  columnPanPointerMove = function columnPanPointerMove(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    panReference: LockedReferenceObject<ColumnPanState | undefined>,
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ): void {
    const pan = panReference.current,
      scroller = scrollReference.current,
      deltaX = event.clientX - (pan?.startX ?? 0);

    if (
      !pan ||
      !scroller ||
      event.pointerId !== pan.pointerId ||
      !doesStartColumnPan(scroller, pan, deltaX)
    ) {
      return;
    }

    applyColumnPanMove(scroller, pan, event);
  },
  markColumnPanClickSuppressed = function markColumnPanClickSuppressed(
    suppressReference: LockedReferenceObject<boolean>,
  ): void {
    Reflect.set(suppressReference, "current", true);
    setTimeout(() => {
      Reflect.set(suppressReference, "current", false);
    }, 0);
  },
  isMatchingColumnPanEvent = function isMatchingColumnPanEvent(
    pan: Readonly<ColumnPanState>,
    event?: LockedReactPointerEvent<LockedHTMLDivElement>,
  ): boolean {
    return event?.pointerId === undefined || event.pointerId === pan.pointerId;
  },
  columnPanPointerEnd = function columnPanPointerEnd(
    core: Readonly<ColumnPanEventCore>,
    options: Readonly<ColumnPanEventOptions>,
    event?: LockedReactPointerEvent<LockedHTMLDivElement>,
  ): void {
    const pan = core.columnPanReference.current;

    if (!pan || !isMatchingColumnPanEvent(pan, event)) {
      return;
    }

    if (pan.active) {
      markColumnPanClickSuppressed(core.suppressColumnPanClickReference);
    }

    Reflect.set(core.columnPanReference, "current", undefined);
    options.onPanEnd?.();
    options.scrollRef.current?.classList.remove("is-panning");
  },
  columnPanClickCapture = function columnPanClickCapture(
    suppressReference: LockedReferenceObject<boolean>,
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ): void {
    if (!suppressReference.current) {
      return;
    }

    Reflect.set(suppressReference, "current", false);
    event.preventDefault();
    event.stopPropagation();
  },
  columnPanEventHelpersModule = {
    columnPanClickCapture,
    columnPanMouseDown,
    columnPanPointerDown,
    columnPanPointerEnd,
    columnPanPointerMove,
  };

export default columnPanEventHelpersModule;
