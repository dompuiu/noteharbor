const DEFAULT_OVERSCAN = 4,
  DEFAULT_ROW_HEIGHT = 45,
  resolveScrollAlign = function resolveScrollAlign(
    isPinToTop: boolean,
  ): "start" | "auto" {
    if (isPinToTop) {
      return "start";
    }
    return "auto";
  },
  resolveBottomSpacerHeight = function resolveBottomSpacerHeight(
    lastVirtualRow: { readonly end: number } | undefined,
    rowVirtualizer: { readonly getTotalSize: () => number },
  ): number {
    if (lastVirtualRow) {
      return rowVirtualizer.getTotalSize() - lastVirtualRow.end;
    }
    return 0;
  },
  resolveCurrentRowElement = function resolveCurrentRowElement(
    rowElements: Readonly<Map<number, LockedHTMLElement>>,
    focusedRowId: number | undefined,
    currentIndex: number,
  ): LockedHTMLElement | undefined {
    if (currentIndex === 0 && focusedRowId !== undefined) {
      return rowElements.get(focusedRowId) ?? undefined;
    }
    return undefined;
  },
  resolveMoveBaseIndex = function resolveMoveBaseIndex(
    currentIndex: number,
    offset: number,
  ): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }
    if (offset > 0) {
      return -1;
    }
    return 0;
  },
  resolvePageBaseIndex = function resolvePageBaseIndex(
    currentIndex: number,
    firstVisibleIndex: number,
    rowCount: number,
  ): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }
    return Math.min(Math.max(firstVisibleIndex, 0), rowCount - 1);
  },
  resolveClampedIndex = function resolveClampedIndex(
    baseIndex: number,
    delta: number,
    rowCount: number,
  ): number {
    return Math.min(Math.max(baseIndex + delta, 0), rowCount - 1);
  },
  resolveAfterFocus = function resolveAfterFocus(
    targetId: number,
    onAfterFocus: ((noteId: number) => void) | undefined,
  ): (() => void) | undefined {
    if (onAfterFocus) {
      return () => {
        onAfterFocus(targetId);
      };
    }
    return undefined;
  },
  focusControlFor = function focusControlFor(
    element: LockedHTMLElement,
    selector: string | undefined,
  ): LockedHTMLElement | HTMLElement | undefined {
    if (selector !== undefined && selector.length > 0) {
      return element.querySelector<HTMLElement>(selector) ?? undefined;
    }
    return element;
  },
  focusElement = function focusElement(
    element: LockedHTMLElement,
    selector: string | undefined,
  ): void {
    const control = focusControlFor(element, selector);

    (control ?? element).focus({ preventScroll: true });
  },
  targetScrollTopForRow = function targetScrollTopForRow(
    scroller: LockedHTMLDivElement,
    element: LockedHTMLElement,
  ): number {
    const headerBottom =
        scroller.querySelector("thead")?.getBoundingClientRect().bottom ?? 0,
      scrollerBox = scroller.getBoundingClientRect(),
      rowBox = element.getBoundingClientRect();

    if (rowBox.top < headerBottom) {
      return scroller.scrollTop - (headerBottom - rowBox.top);
    }
    if (rowBox.bottom > scrollerBox.bottom) {
      return scroller.scrollTop + (rowBox.bottom - scrollerBox.bottom);
    }
    return scroller.scrollTop;
  },
  ensureRowVisibleInScroller = function ensureRowVisibleInScroller(
    scroller: LockedHTMLDivElement | null,
    element: LockedHTMLElement,
  ): void {
    if (!scroller) {
      return;
    }
    Reflect.set(
      scroller,
      "scrollTop",
      targetScrollTopForRow(scroller, element),
    );
  },
  pinRowToTopInScroller = function pinRowToTopInScroller(
    scroller: LockedHTMLDivElement | null,
    element: LockedHTMLElement,
  ): void {
    if (!scroller) {
      return;
    }

    {
      const headerBottom =
        scroller.querySelector("thead")?.getBoundingClientRect().bottom ?? 0;
      Reflect.set(
        scroller,
        "scrollTop",
        scroller.scrollTop +
          (element.getBoundingClientRect().top - headerBottom),
      );
    }
  },
  revealElementInScroller = function revealElementInScroller(
    scroller: LockedHTMLDivElement | null,
    element: LockedHTMLElement,
    isPinToTop: boolean,
  ): void {
    if (isPinToTop) {
      pinRowToTopInScroller(scroller, element);
    } else {
      ensureRowVisibleInScroller(scroller, element);
    }
  },
  tableCursorHelpersModule = {
    DEFAULT_OVERSCAN,
    DEFAULT_ROW_HEIGHT,
    ensureRowVisibleInScroller,
    focusElement,
    pinRowToTopInScroller,
    resolveAfterFocus,
    resolveBottomSpacerHeight,
    resolveClampedIndex,
    resolveCurrentRowElement,
    resolveMoveBaseIndex,
    resolvePageBaseIndex,
    resolveScrollAlign,
    revealElementInScroller,
  };

export default tableCursorHelpersModule;
