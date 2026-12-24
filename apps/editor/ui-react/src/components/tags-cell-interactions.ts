import { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import tagsCellPopoverModule from "./tags-cell-popover";
import tagsCellPositionModule from "./tags-cell-position";

type Timeout = ReturnType<typeof setTimeout>;

interface ScheduledTimeout {
  readonly cancel: () => void;
  readonly schedule: () => void;
}

interface TagsTimers {
  readonly close: ScheduledTimeout;
  readonly open: ScheduledTimeout;
}

interface PointerEventHandlers {
  readonly onBlur: () => void;
  readonly onClick: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onFocus: () => void;
  readonly onMouseEnter: () => void;
  readonly onMouseLeave: () => void;
}

interface TriggerEventHandlers extends PointerEventHandlers {
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onMouseDown: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
}

interface PopoverEventHandlers {
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onMouseEnter: () => void;
  readonly onMouseLeave: () => void;
}

interface TriggerHandlerOptions {
  readonly isOpen: boolean;
  readonly popoverReference: {
    readonly current: LockedHTMLDivElement | null;
  };
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly timers: TagsTimers;
}

interface PopoverHandlerOptions {
  readonly popoverReference: {
    readonly current: LockedHTMLDivElement | null;
  };
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly timers: TagsTimers;
  readonly triggerReference: {
    readonly current: LockedHTMLButtonElement | null;
  };
}

const { handlePopoverKeyDownEvent, handleTriggerMouseDown } =
    tagsCellPopoverModule,
  { tagsPopoverCloseDelay, tagsPopoverOpenDelay } = tagsCellPositionModule,
  cancelScheduledTimeout = function cancelScheduledTimeout(reference: {
    readonly current: Readonly<Timeout> | undefined;
  }): void {
    if (!reference.current) {
      return;
    }
    clearTimeout(reference.current);
    Reflect.set(reference, "current", undefined);
  },
  scheduleTimeout = function scheduleTimeout(
    reference: { readonly current: Readonly<Timeout> | undefined },
    timeout: Readonly<Timeout>,
  ): void {
    cancelScheduledTimeout(reference);
    Reflect.set(reference, "current", timeout);
  },
  useScheduledTimeout = function useScheduledTimeout(
    setValue: Dispatch<SetStateAction<boolean>>,
    isNextValue: boolean,
    delay: number,
  ): ScheduledTimeout {
    const reference = useRef<Timeout | undefined>(undefined),
      cancel = (): void => {
        cancelScheduledTimeout(reference);
      },
      schedule = (): void => {
        scheduleTimeout(reference, setTimeout(setValue, delay, isNextValue));
      };
    useEffect(() => cancel, []);
    return { cancel, schedule };
  },
  useTagsTimers = function useTagsTimers(
    setIsOpen: Dispatch<SetStateAction<boolean>>,
  ): TagsTimers {
    const open = useScheduledTimeout(setIsOpen, true, tagsPopoverOpenDelay),
      close = useScheduledTimeout(setIsOpen, false, tagsPopoverCloseDelay);
    return { close, open };
  },
  createMouseLeaveHandler = function createMouseLeaveHandler(
    timers: TagsTimers,
  ): () => void {
    return (): void => {
      timers.open.cancel();
      timers.close.schedule();
    };
  },
  createTriggerMouseEnterHandler = function createTriggerMouseEnterHandler(
    timers: TagsTimers,
  ): () => void {
    return (): void => {
      timers.close.cancel();
      timers.open.schedule();
    };
  },
  createTriggerFocusHandler = function createTriggerFocusHandler(
    timers: TagsTimers,
    setIsOpen: Dispatch<SetStateAction<boolean>>,
  ): () => void {
    return (): void => {
      timers.open.cancel();
      timers.close.cancel();
      setIsOpen(true);
    };
  },
  createTriggerClickHandler = function createTriggerClickHandler(
    timers: TagsTimers,
    setIsOpen: Dispatch<SetStateAction<boolean>>,
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return (event): void => {
      event.stopPropagation();
      timers.open.cancel();
      timers.close.cancel();
      setIsOpen((current) => !current);
    };
  },
  createTriggerKeyDownHandler = function createTriggerKeyDownHandler(
    isOpen: boolean,
    popoverReference: {
      readonly current: LockedHTMLDivElement | null;
    },
  ): (event: LockedReactKeyboardEvent<LockedHTMLButtonElement>) => void {
    return (event): void => {
      if (event.key !== "Tab" || event.shiftKey || !isOpen) {
        return;
      }
      const firstButton =
        popoverReference.current?.querySelector<HTMLButtonElement>("button");
      if (!firstButton) {
        return;
      }
      event.preventDefault();
      firstButton.focus();
    };
  },
  createPopoverKeyDownHandler = function createPopoverKeyDownHandler(
    popoverReference: {
      readonly current: LockedHTMLDivElement | null;
    },
    setIsOpen: Dispatch<SetStateAction<boolean>>,
    triggerReference: {
      readonly current: LockedHTMLButtonElement | null;
    },
  ): (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      handlePopoverKeyDownEvent({
        event,
        popoverRef: popoverReference,
        setIsOpen,
        triggerRef: triggerReference,
      });
    };
  },
  createPointerEventHandlers = function createPointerEventHandlers(
    timers: TagsTimers,
    setIsOpen: Dispatch<SetStateAction<boolean>>,
  ): PointerEventHandlers {
    const mouseLeave = createMouseLeaveHandler(timers);
    return {
      onBlur: mouseLeave,
      onClick: createTriggerClickHandler(timers, setIsOpen),
      onFocus: createTriggerFocusHandler(timers, setIsOpen),
      onMouseEnter: createTriggerMouseEnterHandler(timers),
      onMouseLeave: mouseLeave,
    };
  },
  createTriggerEventHandlers = function createTriggerEventHandlers(
    options: TriggerHandlerOptions,
  ): TriggerEventHandlers {
    return {
      ...createPointerEventHandlers(options.timers, options.setIsOpen),
      onKeyDown: createTriggerKeyDownHandler(
        options.isOpen,
        options.popoverReference,
      ),
      onMouseDown: handleTriggerMouseDown,
    };
  },
  createPopoverEventHandlers = function createPopoverEventHandlers(
    options: PopoverHandlerOptions,
  ): PopoverEventHandlers {
    const mouseLeave = createMouseLeaveHandler(options.timers);
    return {
      onBlur: mouseLeave,
      onFocus: options.timers.close.cancel,
      onKeyDown: createPopoverKeyDownHandler(
        options.popoverReference,
        options.setIsOpen,
        options.triggerReference,
      ),
      onMouseEnter: options.timers.close.cancel,
      onMouseLeave: mouseLeave,
    };
  },
  tagsCellInteractionsModule = {
    createPopoverEventHandlers,
    createTriggerEventHandlers,
    useTagsTimers,
  };

export default tagsCellInteractionsModule;
