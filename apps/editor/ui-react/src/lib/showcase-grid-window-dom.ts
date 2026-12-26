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

const requireOptionalElement = function requireOptionalElement(
    element: LockedHTMLElement | undefined,
  ): HTMLElement | undefined {
    if (element === undefined) {
      return undefined;
    }
    return domTypeGuards.requireHTMLElement(element);
  },
  createResizeObserver = function createResizeObserver(
    options: Readonly<ResizeObserverOptions>,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(options.listener);
    observer.observe(domTypeGuards.requireHTMLElement(options.grid));
    if (options.scroller) {
      observer.observe(domTypeGuards.requireHTMLElement(options.scroller));
    }
    return observer;
  },
  cancelFrame = function cancelFrame(
    reference: Readonly<FrameReference>,
  ): void {
    const { current } = reference;
    if (current === undefined) {
      return;
    }
    cancelAnimationFrame(current);
    Reflect.set(reference, "current", undefined);
  },
  scheduleFrame = function scheduleFrame(
    reference: Readonly<FrameReference>,
    callback: () => void,
  ): void {
    if (reference.current !== undefined) {
      return;
    }
    const frame = requestAnimationFrame((): void => {
      Reflect.set(reference, "current", undefined);
      callback();
    });
    Reflect.set(reference, "current", frame);
  },
  frameSchedulerFor = function frameSchedulerFor(
    reference: Readonly<FrameReference>,
    callback: () => void,
  ): FrameScheduler {
    return {
      cancel: (): void => {
        cancelFrame(reference);
      },
      schedule: (): void => {
        scheduleFrame(reference, callback);
      },
    };
  },
  createFrameScheduler = function createFrameScheduler(
    callback: () => void,
  ): FrameScheduler {
    const reference: FrameReference = { current: undefined };
    return frameSchedulerFor(reference, callback);
  },
  createListenerResources = function createListenerResources(
    options: Readonly<ListenerAttachOptions>,
  ): ListenerResources {
    const scroller = requireOptionalElement(options.scroller),
      target: EventTarget = scroller ?? globalThis,
      scrollScheduler = createFrameScheduler(options.onScroll),
      resizeScheduler = createFrameScheduler(options.onResize),
      observer = createResizeObserver({
        grid: options.grid,
        listener: resizeScheduler.schedule,
        scroller: options.scroller,
      });
    return { observer, resizeScheduler, scrollScheduler, target };
  },
  attachGridWindowListeners = function attachGridWindowListeners(
    options: Readonly<ListenerAttachOptions>,
  ): () => void {
    const { observer, resizeScheduler, scrollScheduler, target } =
      createListenerResources(options);
    target.addEventListener("scroll", scrollScheduler.schedule, {
      passive: true,
    });
    addEventListener("resize", resizeScheduler.schedule);
    return (): void => {
      target.removeEventListener("scroll", scrollScheduler.schedule);
      removeEventListener("resize", resizeScheduler.schedule);
      scrollScheduler.cancel();
      resizeScheduler.cancel();
      observer?.disconnect();
    };
  },
  showcaseGridWindowDomModule = {
    attachGridWindowListeners,
  };

export default showcaseGridWindowDomModule;
