import tableColumnPanModule from "./table-column-pan";

const { clampColumnScrollLeft, isColumnPanShadowVisible } =
    tableColumnPanModule,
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
  toggleScrollClass = function toggleScrollClass(
    scroller: Readonly<LockedHTMLDivElement>,
    token: string,
    isVisible: boolean,
  ): void {
    scroller.classList.toggle(token, isVisible);
  },
  isColumnScrollOverflowing = function isColumnScrollOverflowing(
    scroller: LockedHTMLDivElement,
  ): boolean {
    const { scrollLeft } = scroller,
      maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth),
      isOverflow = maxScrollLeft > 1;

    toggleScrollClass(scroller, "is-overflowing", isOverflow);
    toggleScrollClass(
      scroller,
      "is-scrolled-x",
      isColumnPanShadowVisible(scrollLeft),
    );
    toggleScrollClass(
      scroller,
      "is-scrolled-end",
      isOverflow && scrollLeft >= maxScrollLeft - 1,
    );
    return isOverflow;
  },
  isSyncColumnScroll = function isSyncColumnScroll(
    scroller: LockedHTMLDivElement | undefined,
  ): boolean {
    if (!scroller) {
      return false;
    }

    return isColumnScrollOverflowing(scroller);
  },
  resolveColumnScroller = function resolveColumnScroller(
    scroller: LockedHTMLDivElement | null | undefined,
  ): LockedHTMLDivElement | undefined {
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
  doesPanColumnsBy = function doesPanColumnsBy(
    scroller: LockedHTMLDivElement | undefined,
    delta: number,
  ): boolean {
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
    scroller: LockedHTMLDivElement | undefined,
    isForward: boolean,
  ): boolean {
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
  resetColumnScroll = function resetColumnScroll(
    scroller: LockedHTMLDivElement | null | undefined,
  ): void {
    if (!scroller) {
      return;
    }

    Reflect.set(scroller, "scrollLeft", 0);
    isSyncColumnScroll(scroller);
  },
  columnPanScrollModule = {
    doesPanColumnsBy,
    doesPanColumnsToEdge,
    isSyncColumnScroll,
    resetColumnScroll,
    resolveColumnScroller,
  };

export default columnPanScrollModule;
