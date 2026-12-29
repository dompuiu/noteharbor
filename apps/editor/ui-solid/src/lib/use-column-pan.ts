/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Pan controller coordinates pointer capture, horizontal scroll classes and keyboard pan availability while keeping helpers readable. */
import { createEffect, createSignal, onSettled } from "solid-js";
import type TableViewTypes from "../types/table-view";

interface PanState {
  active: boolean;
  pointerId: number;
  startScrollLeft: number;
  startX: number;
}

interface UseColumnPanOptions {
  readonly measure: () => unknown;
  readonly onPanEnd?: () => void;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const COLUMN_SCROLL_STEP = 200,
  PAN_SLOP = 2,
  SHADOW_SLOP = 2,
  ignoredTarget =
    "input, textarea, select, [contenteditable='true'], [draggable='true'], .drag-handle",
  finite = function finite(value: number): number {
    if (Number.isFinite(value)) {
      return value;
    }
    return 0;
  },
  clampLeft = function clampLeft(
    current: number,
    delta: number,
    limit: number,
  ): number {
    const start = finite(current);
    let max = 0;
    if (Number.isFinite(limit) && limit > 0) {
      max = limit;
    }
    return Math.min(Math.max(start + finite(delta), 0), max);
  },
  canTargetPan = function canTargetPan(
    target: LockedEventTarget | null | undefined,
  ): boolean {
    return !(target instanceof Element && target.closest(ignoredTarget));
  },
  toggleClass = function toggleClass(
    scroller: LockedHTMLDivElement,
    name: string,
    isEnabled: boolean,
  ): void {
    scroller.classList.toggle(name, isEnabled);
  },
  scrollOverflow = function scrollOverflow(
    scroller: LockedHTMLDivElement,
  ): number {
    return Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  },
  isScrollerOverflowing = function isScrollerOverflowing(
    scroller: LockedHTMLDivElement | undefined,
  ): boolean {
    if (!scroller) {
      return false;
    }
    return scrollOverflow(scroller) > 1;
  },
  applyScrollState = function applyScrollState(
    scroller: LockedHTMLDivElement,
  ): void {
    const maxLeft = scrollOverflow(scroller),
      isOverflowing = maxLeft > 1;
    toggleClass(scroller, "is-overflowing", isOverflowing);
    toggleClass(scroller, "is-scrolled-x", scroller.scrollLeft > SHADOW_SLOP);
    toggleClass(
      scroller,
      "is-scrolled-end",
      isOverflowing && scroller.scrollLeft >= maxLeft - 1,
    );
  },
  scrollToLeft = function scrollToLeft(
    scroller: LockedHTMLDivElement,
    left: number,
  ): void {
    if (typeof scroller.scrollTo === "function") {
      scroller.scrollTo({ behavior: "smooth", left });
      return;
    }
    Reflect.set(scroller, "scrollLeft", left);
    applyScrollState(scroller);
  },
  beginPan = function beginPan(
    pan: PanState,
    target: LockedHTMLDivElement,
  ): void {
    pan.active = true;
    target.classList.add("is-panning");
    if (typeof target.setPointerCapture === "function") {
      target.setPointerCapture(pan.pointerId);
    }
    getSelection()?.removeAllRanges();
  },
  didApplyPanMove = function didApplyPanMove(
    event: LockedDOMPointerEvent<LockedHTMLDivElement>,
    pan: PanState,
    target: LockedHTMLDivElement,
  ): boolean {
    const delta = event.clientX - pan.startX;
    if (!pan.active) {
      if (Math.abs(delta) < PAN_SLOP) {
        return false;
      }
      beginPan(pan, target);
    }
    event.preventDefault();
    Reflect.set(
      target,
      "scrollLeft",
      clampLeft(
        pan.startScrollLeft,
        -delta,
        target.scrollWidth - target.clientWidth,
      ),
    );
    return true;
  },
  useColumnPan = function useColumnPan(
    options: Readonly<UseColumnPanOptions>,
  ): TableViewTypes.ColumnPan {
    const activePan: LockedReferenceObject<PanState | undefined> = {
        current: undefined,
      },
      suppressClick: LockedReferenceObject<boolean> = { current: false },
      [available, setAvailable] = createSignal(false),
      availability = { isOverflowing: false },
      scroller = (): LockedHTMLDivElement | undefined =>
        options.scrollRef.current ?? undefined,
      isColumnPanAvailableFor = function isColumnPanAvailableFor(
        target: LockedHTMLDivElement | undefined,
      ): boolean {
        const isOverflowing = isScrollerOverflowing(target);
        if (target) {
          applyScrollState(target);
        }
        if (availability.isOverflowing !== isOverflowing) {
          availability.isOverflowing = isOverflowing;
          setAvailable(isOverflowing);
        }
        return isOverflowing;
      },
      isColumnPanAvailable = function isColumnPanAvailable(
        explicit?: LockedHTMLDivElement,
      ): boolean {
        return isColumnPanAvailableFor(explicit ?? scroller());
      },
      stop = function stop(
        event?: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ): void {
        const pan = activePan.current;
        if (!pan || (event && event.pointerId !== pan.pointerId)) {
          return;
        }
        if (pan.active) {
          suppressClick.current = true;
          setTimeout(() => {
            suppressClick.current = false;
          }, 0);
        }
        activePan.current = undefined;
        options.onPanEnd?.();
        options.scrollRef.current?.classList.remove("is-panning");
      },
      move = function move(
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ): void {
        const pan = activePan.current,
          target = scroller();
        if (!pan || !target || event.pointerId !== pan.pointerId) {
          return;
        }
        if (didApplyPanMove(event, pan, target)) {
          isColumnPanAvailable(target);
        }
      },
      down = function down(
        event: LockedDOMPointerEvent<LockedHTMLDivElement>,
      ): void {
        activePan.current = undefined;
        const target = scroller();
        if (
          event.button !== 0 ||
          event.pointerType === "touch" ||
          !target ||
          target.scrollWidth <= target.clientWidth + 1 ||
          !canTargetPan(event.target)
        ) {
          return;
        }
        activePan.current = {
          active: false,
          pointerId: event.pointerId,
          startScrollLeft: target.scrollLeft,
          startX: event.clientX,
        };
      },
      mouseDown = function mouseDown(
        event: LockedDOMMouseEvent<LockedHTMLDivElement>,
      ): void {
        if (activePan.current) {
          event.preventDefault();
        }
      },
      clickCapture = function clickCapture(
        event: LockedDOMMouseEvent<LockedHTMLDivElement>,
      ): void {
        if (!suppressClick.current) {
          return;
        }
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
      cancelOnBlur = function cancelOnBlur(): void {
        if (activePan.current) {
          stop();
        }
      },
      canPanColumnsBy = function canPanColumnsBy(delta: number): boolean {
        const target = scroller();
        if (!target || !isScrollerOverflowing(target)) {
          return false;
        }
        scrollToLeft(
          target,
          clampLeft(
            target.scrollLeft,
            delta,
            target.scrollWidth - target.clientWidth,
          ),
        );
        return true;
      },
      canPanColumnsToEdge = function canPanColumnsToEdge(
        isForward: boolean,
      ): boolean {
        const target = scroller();
        if (!target || !isScrollerOverflowing(target)) {
          return false;
        }
        if (isForward) {
          scrollToLeft(target, target.scrollWidth);
        } else {
          scrollToLeft(target, 0);
        }
        return true;
      },
      resetColumnScroll = function resetColumnScroll(
        explicit?: LockedHTMLDivElement | null,
      ): void {
        let target = explicit;
        if (target === undefined) {
          target = scroller();
        }
        if (!target) {
          return;
        }
        Reflect.set(target, "scrollLeft", 0);
        isColumnPanAvailableFor(target);
      };

    createEffect(
      () => {
        options.measure();
        return scroller();
      },
      (target) => {
        isColumnPanAvailableFor(target);
      },
    );

    onSettled((): (() => void) => {
      window.addEventListener("blur", cancelOnBlur);
      return (): void => {
        window.removeEventListener("blur", cancelOnBlur);
      };
    });

    return {
      columnPanAvailable: available,
      handleColumnPanClickCapture: clickCapture,
      handleColumnPanMouseDown: mouseDown,
      handleColumnPanPointerDown: down,
      handleColumnPanPointerEnd: stop,
      handleColumnPanPointerMove: move,
      panColumnsBy: canPanColumnsBy,
      panColumnsToEdge: canPanColumnsToEdge,
      resetColumnScroll,
      scrollHandlers: {
        onClickCapture: clickCapture,
        onLostPointerCapture: stop,
        onMouseDown: mouseDown,
        onPointerCancel: stop,
        onPointerDown: down,
        onPointerMove: move,
        onPointerUp: stop,
      },
      syncColumnScroll: isColumnPanAvailable,
    };
  };

// eslint-disable-next-line import/no-named-export -- Shared column scroll step is part of the hook contract.
export { COLUMN_SCROLL_STEP };
export default useColumnPan;
