/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-grid-window-dom module keeps the ported React structure and co-located mutable DOM handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import domTypeGuards from "./dom-guards";

interface ListenerCallbacks {
  readonly onResize: () => void;
  readonly onScroll: () => void;
}

interface ListenerAttachOptions extends ListenerCallbacks {
  readonly grid: LockedHTMLElement;
  readonly scroller: LockedHTMLElement | undefined;
}

interface ResizeObserverOptions {
  readonly grid: LockedHTMLElement;
  readonly listener: () => void;
  readonly scroller: LockedHTMLElement | undefined;
}

interface FrameScheduler {
  readonly cancel: () => void;
  readonly schedule: () => void;
}

interface ListenerCleanup {
  readonly observer: ResizeObserver | undefined;
  readonly resizeScheduler: FrameScheduler;
  readonly scrollScheduler: FrameScheduler;
  readonly target: EventTarget;
}

type ListenerResources = ListenerCleanup;

type FrameReference = LockedReferenceObject<number | undefined>;

interface ResizeSnapshot {
  gridWidth: number;
  scrollerHeight: number;
  scrollerWidth: number;
}

interface ResizeContext {
  readonly grid: HTMLElement;
  readonly scroller: HTMLElement | undefined;
  readonly snapshot: ResizeSnapshot;
}

const requireOptionalElementSolid = function requireOptionalElementSolid(
    /* jscpd:ignore-end */
    elementSolid: LockedHTMLElement | undefined,
  ): HTMLElement | undefined {
    if (elementSolid === undefined) {
      return undefined;
    }
    return domTypeGuards.requireHTMLElement(elementSolid);
  },
  hasResizeChangedSolid = function hasResizeChangedSolid(
    previousSolid: number,
    nextSolid: number,
  ): boolean {
    return !Number.isNaN(previousSolid) && nextSolid !== previousSolid;
  },
  hasGridResizedSolid = function hasGridResizedSolid(
    entrySolid: Readonly<ResizeObserverEntry>,
    contextSolid: Readonly<ResizeContext>,
  ): boolean {
    const widthSolid = entrySolid.contentRect.width,
      hasChangedSolid = hasResizeChangedSolid(
        contextSolid.snapshot.gridWidth,
        widthSolid,
      );
    contextSolid.snapshot.gridWidth = widthSolid;
    return hasChangedSolid;
  },
  hasScrollerResizedSolid = function hasScrollerResizedSolid(
    entrySolid: Readonly<ResizeObserverEntry>,
    contextSolid: Readonly<ResizeContext>,
  ): boolean {
    const widthSolid = entrySolid.contentRect.width,
      heightSolid = entrySolid.contentRect.height,
      hasChangedSolid =
        hasResizeChangedSolid(
          contextSolid.snapshot.scrollerWidth,
          widthSolid,
        ) ||
        hasResizeChangedSolid(
          contextSolid.snapshot.scrollerHeight,
          heightSolid,
        );
    contextSolid.snapshot.scrollerWidth = widthSolid;
    contextSolid.snapshot.scrollerHeight = heightSolid;
    return hasChangedSolid;
  },
  hasEntryResizedSolid = function hasEntryResizedSolid(
    entrySolid: Readonly<ResizeObserverEntry>,
    contextSolid: Readonly<ResizeContext>,
  ): boolean {
    if (entrySolid.target === contextSolid.grid) {
      return hasGridResizedSolid(entrySolid, contextSolid);
    }
    if (entrySolid.target !== contextSolid.scroller) {
      return false;
    }
    return hasScrollerResizedSolid(entrySolid, contextSolid);
  },
  createResizeListenerSolid = function createResizeListenerSolid(
    optionsSolid: Readonly<ResizeObserverOptions>,
    contextSolid: Readonly<ResizeContext>,
  ): (entriesSolid: readonly ResizeObserverEntry[]) => void {
    return function handleResizeEntriesSolid(
      entriesSolid: readonly ResizeObserverEntry[],
    ): void {
      if (entriesSolid.length === 0) {
        optionsSolid.listener();
        return;
      }
      let shouldRefreshSolid = false;
      for (const entrySolid of entriesSolid) {
        if (hasEntryResizedSolid(entrySolid, contextSolid)) {
          shouldRefreshSolid = true;
        }
      }
      if (shouldRefreshSolid) {
        optionsSolid.listener();
      }
    };
  },
  createResizeObserverSolid = function createResizeObserverSolid(
    optionsSolid: Readonly<ResizeObserverOptions>,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const gridSolid = domTypeGuards.requireHTMLElement(optionsSolid.grid),
      scrollerSolid = requireOptionalElementSolid(optionsSolid.scroller),
      contextSolid: ResizeContext = {
        grid: gridSolid,
        scroller: scrollerSolid,
        snapshot: {
          gridWidth: Number.NaN,
          scrollerHeight: Number.NaN,
          scrollerWidth: Number.NaN,
        },
      },
      observerSolid = new ResizeObserver(
        createResizeListenerSolid(optionsSolid, contextSolid),
      );
    observerSolid.observe(gridSolid);
    if (scrollerSolid) {
      observerSolid.observe(scrollerSolid);
    }
    return observerSolid;
  },
  cancelFrameSolid = function cancelFrameSolid(
    referenceSolid: Readonly<FrameReference>,
  ): void {
    const { current: currentSolid } = referenceSolid;
    if (currentSolid === undefined) {
      return;
    }
    cancelAnimationFrame(currentSolid);
    Reflect.set(referenceSolid, "current", undefined);
  },
  scheduleFrameSolid = function scheduleFrameSolid(
    referenceSolid: Readonly<FrameReference>,
    callbackSolid: () => void,
  ): void {
    if (referenceSolid.current !== undefined) {
      return;
    }
    const frameSolid = requestAnimationFrame((): void => {
      Reflect.set(referenceSolid, "current", undefined);
      callbackSolid();
    });
    Reflect.set(referenceSolid, "current", frameSolid);
  },
  frameSchedulerForSolid = function frameSchedulerForSolid(
    referenceSolid: Readonly<FrameReference>,
    callbackSolid: () => void,
  ): FrameScheduler {
    return {
      cancel: (): void => {
        cancelFrameSolid(referenceSolid);
      },
      schedule: (): void => {
        scheduleFrameSolid(referenceSolid, callbackSolid);
      },
    };
  },
  createFrameSchedulerSolid = function createFrameSchedulerSolid(
    callbackSolid: () => void,
  ): FrameScheduler {
    const referenceSolid: FrameReference = { current: undefined };
    return frameSchedulerForSolid(referenceSolid, callbackSolid);
  },
  createListenerResourcesSolid = function createListenerResourcesSolid(
    optionsSolid: Readonly<ListenerAttachOptions>,
  ): ListenerResources {
    const scrollerSolid = requireOptionalElementSolid(optionsSolid.scroller),
      targetSolid: EventTarget = scrollerSolid ?? globalThis,
      scrollSchedulerSolid = createFrameSchedulerSolid(optionsSolid.onScroll),
      resizeSchedulerSolid = createFrameSchedulerSolid(optionsSolid.onResize),
      observerSolid = createResizeObserverSolid({
        grid: optionsSolid.grid,
        listener: resizeSchedulerSolid.schedule,
        scroller: optionsSolid.scroller,
      });
    return {
      observer: observerSolid,
      resizeScheduler: resizeSchedulerSolid,
      scrollScheduler: scrollSchedulerSolid,
      target: targetSolid,
    };
  },
  attachGridWindowListenersSolid = function attachGridWindowListenersSolid(
    optionsSolid: Readonly<ListenerAttachOptions>,
  ): () => void {
    const {
      observer: observerSolid,
      resizeScheduler: resizeSchedulerSolid,
      scrollScheduler: scrollSchedulerSolid,
      target: targetSolid,
    } = createListenerResourcesSolid(optionsSolid);
    targetSolid.addEventListener("scroll", scrollSchedulerSolid.schedule, {
      passive: true,
    });
    addEventListener("resize", resizeSchedulerSolid.schedule);
    return (): void => {
      targetSolid.removeEventListener("scroll", scrollSchedulerSolid.schedule);
      removeEventListener("resize", resizeSchedulerSolid.schedule);
      scrollSchedulerSolid.cancel();
      resizeSchedulerSolid.cancel();
      observerSolid?.disconnect();
    };
  },
  showcaseGridWindowDomModuleSolid = {
    attachGridWindowListeners: attachGridWindowListenersSolid,
  };

export default showcaseGridWindowDomModuleSolid;
