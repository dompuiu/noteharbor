import type { Dispatch, SetStateAction } from "react";
import domTypeGuards from "../lib/dom-guards";
import tagChipPlanModule from "../lib/tag-chip-plan";

interface PopoverPosition {
  readonly left: number;
  readonly top: number;
}

// The popover's size and its hover delays. They size the box the position
// Maths works against and pace opening so a pointer passing over the chip
// Does not flash a tag list.
const { tableTagClass } = tagChipPlanModule,
  tagsPopoverWidth = 280,
  tagsPopoverMaxHeight = 320,
  tagsPopoverOpenDelay = 300,
  tagsPopoverCloseDelay = 150,
  tagsPopoverGap = 6,
  tagsPopoverEdge = 8,
  // Anchors the popover under `bounds` (the trigger's rect), flipping above it
  // When there isn't room below, given the popover's (real or estimated) height.
  computePopoverTop = function computePopoverTop(
    bounds: LockedDOMRect,
    height: number,
  ): number {
    const spaceBelow = window.innerHeight - bounds.bottom - tagsPopoverGap,
      spaceAbove = bounds.top - tagsPopoverGap;

    if (spaceBelow >= height || spaceBelow >= spaceAbove) {
      return Math.min(
        bounds.bottom + tagsPopoverGap,
        window.innerHeight - height - tagsPopoverEdge,
      );
    }
    return Math.max(tagsPopoverEdge, bounds.top - height - tagsPopoverGap);
  },
  measuredPopoverHeight = function measuredPopoverHeight({
    popoverHeightRef,
    popoverPosition,
    popoverRef,
  }: {
    readonly popoverHeightRef: { readonly current: number | undefined };
    readonly popoverPosition: PopoverPosition | undefined;
    readonly popoverRef: { readonly current: LockedHTMLDivElement | null };
  }): number | undefined {
    if (!popoverPosition || !popoverRef.current) {
      return undefined;
    }
    const measuredHeight = popoverRef.current.getBoundingClientRect().height;
    if (popoverHeightRef.current === measuredHeight) {
      return undefined;
    }
    return measuredHeight;
  },
  applyPopoverTop = function applyPopoverTop({
    measuredHeight,
    setPopoverPosition,
    trigger,
  }: {
    readonly measuredHeight: number;
    readonly setPopoverPosition: Dispatch<
      SetStateAction<PopoverPosition | undefined>
    >;
    readonly trigger: LockedHTMLButtonElement;
  }): void {
    const bounds = trigger.getBoundingClientRect(),
      top = computePopoverTop(bounds, measuredHeight);
    setPopoverPosition((current) => {
      if (current) {
        return { ...current, top };
      }
      return current;
    });
  },
  applyPopoverAtTrigger = function applyPopoverAtTrigger({
    measuredHeight,
    setPopoverPosition,
    triggerRef,
  }: {
    readonly measuredHeight: number;
    readonly setPopoverPosition: Dispatch<
      SetStateAction<PopoverPosition | undefined>
    >;
    readonly triggerRef: { readonly current: LockedHTMLButtonElement | null };
  }): void {
    const trigger = triggerRef.current;
    if (!trigger) {
      return;
    }
    applyPopoverTop({ measuredHeight, setPopoverPosition, trigger });
  },
  repositionPopover = function repositionPopover({
    isOpen,
    popoverHeightRef,
    popoverPosition,
    popoverRef,
    setPopoverPosition,
    triggerRef,
  }: {
    readonly isOpen: boolean;
    readonly popoverHeightRef: { readonly current: number | undefined };
    readonly popoverPosition: PopoverPosition | undefined;
    readonly popoverRef: { readonly current: LockedHTMLDivElement | null };
    readonly setPopoverPosition: Dispatch<
      SetStateAction<PopoverPosition | undefined>
    >;
    readonly triggerRef: { readonly current: LockedHTMLButtonElement | null };
  }): void {
    if (!isOpen) {
      return;
    }
    const measuredHeight = measuredPopoverHeight({
      popoverHeightRef,
      popoverPosition,
      popoverRef,
    });
    if (measuredHeight === undefined) {
      return;
    }
    Reflect.set(popoverHeightRef, "current", measuredHeight);
    applyPopoverAtTrigger({ measuredHeight, setPopoverPosition, triggerRef });
  },
  observeResizeTarget = function observeResizeTarget(
    trigger: LockedHTMLButtonElement,
    onMove: () => void,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(onMove);
    observer.observe(domTypeGuards.requireElement(trigger));
    observer.observe(document.documentElement);
    return observer;
  },
  observeIntersectionTarget = function observeIntersectionTarget(
    trigger: LockedHTMLButtonElement,
    onMove: () => void,
  ): IntersectionObserver | undefined {
    if (typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(onMove);
    observer.observe(domTypeGuards.requireElement(trigger));
    return observer;
  },
  observePopoverTarget = function observePopoverTarget(
    trigger: LockedHTMLButtonElement,
    onMove: () => void,
  ): () => void {
    const resizeObserver = observeResizeTarget(trigger, onMove),
      intersectionObserver = observeIntersectionTarget(trigger, onMove);

    return () => {
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  },
  observePopoverPosition = function observePopoverPosition({
    popoverHeightRef,
    setIsOpen,
    setPopoverPosition,
    trigger,
    triggerRef,
  }: {
    readonly popoverHeightRef: { readonly current: number | undefined };
    readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
    readonly setPopoverPosition: Dispatch<
      SetStateAction<PopoverPosition | undefined>
    >;
    readonly trigger: LockedHTMLButtonElement;
    readonly triggerRef: { readonly current: LockedHTMLButtonElement | null };
  }): () => void {
    const updatePosition = function updatePosition(): void {
      const currentTrigger = triggerRef.current;

      if (!currentTrigger) {
        setIsOpen(false);
        return;
      }

      {
        const bounds = currentTrigger.getBoundingClientRect(),
          maxLeft = window.innerWidth - tagsPopoverWidth - tagsPopoverEdge,
          left = Math.max(tagsPopoverEdge, Math.min(bounds.left, maxLeft)),
          // Before the popover has mounted (and given us a real height to
          // Measure), fall back to its max possible height so the first paint
          // Still avoids running off-screen; the layout effect below corrects
          // `top` using the real height as soon as it's known.
          height =
            popoverHeightRef.current ??
            Math.min(
              tagsPopoverMaxHeight,
              window.innerHeight - tagsPopoverEdge * 2,
            ),
          top = computePopoverTop(bounds, height);

        setPopoverPosition({ left, top });
      }
    };

    updatePosition();
    return observePopoverTarget(trigger, updatePosition);
  },
  tagsCellPositionModule = {
    observePopoverPosition,
    repositionPopover,
    tableTagClass,
    tagsPopoverCloseDelay,
    tagsPopoverOpenDelay,
  };

export default tagsCellPositionModule;
