/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, typescript/prefer-readonly-parameter-types -- Pan controller coordinates pointer capture, scroll classes and pan availability while keeping helpers readable. */
import { createEffect, createSignal, onSettled } from "solid-js";
import type TableViewTypes from "../types/table-view";

interface PanState {
  active: boolean;
  limit: number;
  pointerId: number;
  startScrollLeft: number;
  startX: number;
}

interface UseColumnPanOptions {
  readonly canMeasure?: () => boolean;
  readonly measure: () => unknown;
  readonly measureOverflowLimit?: (
    target: LockedHTMLDivElement,
  ) => number | undefined;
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
  scrollToLeft = function scrollToLeft(
    scroller: LockedHTMLDivElement,
    left: number,
    sync: (target: LockedHTMLDivElement) => void,
  ): void {
    if (typeof scroller.scrollTo === "function") {
      scroller.scrollTo({ behavior: "smooth", left });
      return;
    }
    Reflect.set(scroller, "scrollLeft", left);
    sync(scroller);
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
      clampLeft(pan.startScrollLeft, -delta, pan.limit),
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
      overflow = {
        lastScrollLeft: 0,
        maxLeft: 0,
        target: undefined as LockedHTMLDivElement | undefined,
      },
      scroller = (): LockedHTMLDivElement | undefined =>
        options.scrollRef.current ?? undefined,
      updateAvailability = function updateAvailability(
        isOverflowing: boolean,
      ): void {
        if (availability.isOverflowing === isOverflowing) {
          return;
        }
        availability.isOverflowing = isOverflowing;
        setAvailable(isOverflowing);
      },
      updateScrollClasses = function updateScrollClasses(
        target: LockedHTMLDivElement,
        scrollLeft: number,
        isOverflowing: boolean,
      ): void {
        toggleClass(target, "is-scrolled-x", scrollLeft > SHADOW_SLOP);
        toggleClass(
          target,
          "is-scrolled-end",
          isOverflowing && scrollLeft >= overflow.maxLeft - 1,
        );
      },
      measureOverflow = function measureOverflow(
        target: LockedHTMLDivElement,
      ): void {
        const limit = options.measureOverflowLimit?.(target),
          maxLeft = limit ?? scrollOverflow(target),
          isOverflowing = maxLeft > 1;
        // Avoid scroll reads when the width limit is known to skip table layout.
        let scrollLeft = 0;
        if (limit === undefined) {
          const { scrollLeft: domScrollLeft } = target;
          scrollLeft = domScrollLeft;
        } else if (overflow.target === target) {
          scrollLeft = overflow.lastScrollLeft;
        }
        Object.assign(overflow, {
          lastScrollLeft: scrollLeft,
          maxLeft,
          target,
        });
        if (activePan.current) {
          activePan.current.limit = maxLeft;
        }
        updateAvailability(isOverflowing);
        toggleClass(target, "is-overflowing", isOverflowing);
        updateScrollClasses(target, scrollLeft, isOverflowing);
      },
      isTargetOverflowing = function isTargetOverflowing(
        target: LockedHTMLDivElement,
      ): boolean {
        if (overflow.target !== target) {
          measureOverflow(target);
        }
        return availability.isOverflowing;
      },
      clearOverflowCache = function clearOverflowCache(): void {
        Object.assign(overflow, {
          lastScrollLeft: 0,
          maxLeft: 0,
          target: undefined,
        });
        updateAvailability(false);
      },
      isColumnPanAvailableFor = function isColumnPanAvailableFor(
        target: LockedHTMLDivElement | undefined,
      ): boolean {
        if (!target) {
          clearOverflowCache();
          return false;
        }
        measureOverflow(target);
        return availability.isOverflowing;
      },
      syncTargetOverflow = function syncTargetOverflow(
        target: LockedHTMLDivElement,
      ): void {
        if (overflow.target !== target) {
          measureOverflow(target);
          return;
        }
        if (overflow.maxLeft <= 1) {
          return;
        }
        const { scrollLeft } = target;
        if (scrollLeft === overflow.lastScrollLeft) {
          return;
        }
        overflow.lastScrollLeft = scrollLeft;
        updateScrollClasses(target, scrollLeft, availability.isOverflowing);
      },
      isColumnPanAvailable = function isColumnPanAvailable(
        explicit?: LockedHTMLDivElement,
      ): boolean {
        const target = explicit ?? scroller();
        if (!target) {
          clearOverflowCache();
          return false;
        }
        syncTargetOverflow(target);
        return availability.isOverflowing;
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
          syncTargetOverflow(target);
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
          !isTargetOverflowing(target) ||
          !canTargetPan(event.target)
        ) {
          return;
        }
        activePan.current = {
          active: false,
          limit: overflow.maxLeft,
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
        if (!target || !isTargetOverflowing(target)) {
          return false;
        }
        scrollToLeft(
          target,
          clampLeft(target.scrollLeft, delta, overflow.maxLeft),
          syncTargetOverflow,
        );
        return true;
      },
      canPanColumnsToEdge = function canPanColumnsToEdge(
        isForward: boolean,
      ): boolean {
        const target = scroller();
        if (!target || !isTargetOverflowing(target)) {
          return false;
        }
        let left = 0;
        if (isForward) {
          left = overflow.maxLeft;
        }
        scrollToLeft(target, left, syncTargetOverflow);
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
        if (overflow.target === target) {
          overflow.lastScrollLeft = 0;
          updateScrollClasses(target, 0, availability.isOverflowing);
          return;
        }
        measureOverflow(target);
      };

    createEffect(
      () => {
        options.measure();
        return { ready: options.canMeasure?.() ?? true, target: scroller() };
      },
      (state): void => {
        if (!state.ready) {
          return;
        }
        isColumnPanAvailableFor(state.target);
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
