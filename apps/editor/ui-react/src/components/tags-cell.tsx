import {
  type Dispatch,
  type JSX,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import { createPortal } from "react-dom";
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
  handlePopoverTabKey = function handlePopoverTabKey({
    event,
    popoverRef,
    setIsOpen,
    triggerRef,
  }: {
    readonly event: LockedReactKeyboardEvent<LockedHTMLDivElement>;
    readonly popoverRef: { readonly current: LockedHTMLDivElement | null };
    readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
    readonly triggerRef: { readonly current: LockedHTMLButtonElement | null };
  }): void {
    const buttons = [
        ...(popoverRef.current?.querySelectorAll<HTMLButtonElement>("button") ??
          []),
      ],
      isAtLast = !event.shiftKey && document.activeElement === buttons.at(-1),
      atFirst = event.shiftKey && document.activeElement === buttons[0];
    if (!(isAtLast || atFirst)) {
      return;
    }

    event.preventDefault();
    setIsOpen(false);
    triggerRef.current?.focus();
  },
  hiddenTagButtons = function hiddenTagButtons(
    hiddenTags: readonly DomainTypes.Tag[],
    onApplyFilter: (
      tagName: string,
      options: { readonly replace: boolean },
    ) => void,
    setIsOpen: (isValue: boolean) => void,
  ): JSX.Element[] {
    return hiddenTags.map((tag) => {
      const returnValue = (
        <button
          className={tableTagClass}
          key={tag.id || tag.name}
          onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
            event.stopPropagation();
            onApplyFilter(tag.name, {
              replace: event.shiftKey,
            });
            setIsOpen(false);
          }}
          title={tag.name}
          type="button"
        >
          {tag.name}
        </button>
      );
      return returnValue;
    });
  },
  handlePopoverKeyDownEvent = function handlePopoverKeyDownEvent({
    event,
    popoverRef,
    setIsOpen,
    triggerRef,
  }: {
    readonly event: LockedReactKeyboardEvent<LockedHTMLDivElement>;
    readonly popoverRef: { readonly current: LockedHTMLDivElement | null };
    readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
    readonly triggerRef: { readonly current: LockedHTMLButtonElement | null };
  }): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key === "Tab") {
      handlePopoverTabKey({ event, popoverRef, setIsOpen, triggerRef });
    }
  },
  handleTriggerMouseDown = function handleTriggerMouseDown(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ): void {
    // Clicking an unfocused button fires a native focus event before click.
    // Without this, handleTriggerFocus's setIsOpen(true) and this same
    // Click's toggle in handleTriggerClick cancel each other out.
    event.preventDefault();
  },
  TagsCell = function TagsCell({
    onApplyFilter,
    tagPlan,
    tags,
  }: TagsCellProperties): JSX.Element {
    const containerReference = useRef<HTMLDivElement | null>(null),
      triggerReference = useRef<HTMLButtonElement | null>(null),
      popoverReference = useRef<HTMLDivElement | null>(null),
      openTimeoutReference = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      closeTimeoutReference = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      [isOpen, setIsOpen] = useState(false),
      [popoverPosition, setPopoverPosition] = useState<
        | {
            top: number;
            left: number;
          }
        | undefined
      >(),
      popoverHeightReference = useRef<number | undefined>(undefined);

    useEffect((): undefined | (() => void) => {
      if (!isOpen) {
        popoverHeightReference.current = undefined;
        return undefined;
      }

      const trigger = triggerReference.current;

      if (!trigger) {
        setIsOpen(false);
        return undefined;
      }

      return observePopoverPosition({
        popoverHeightRef: popoverHeightReference,
        setIsOpen,
        setPopoverPosition,
        trigger,
        triggerRef: triggerReference,
      });
    }, [isOpen]);

    // The first pass above has to guess the popover's height, since it hasn't
    // Rendered yet. Once it has, re-derive `top` from its actual height so a
    // Short tag list doesn't get positioned as if it were the max height.
    useLayoutEffect(() => {
      repositionPopover({
        isOpen,
        popoverHeightRef: popoverHeightReference,
        popoverPosition,
        popoverRef: popoverReference,
        setPopoverPosition,
        triggerRef: triggerReference,
      });
    }, [isOpen, popoverPosition]);

    useEffect(() => {
      const returnValue = (): void => {
        if (openTimeoutReference.current) {
          clearTimeout(openTimeoutReference.current);
        }

        if (closeTimeoutReference.current) {
          clearTimeout(closeTimeoutReference.current);
        }
      };
      return returnValue;
    }, []);

    {
      const cancelScheduledOpen = function cancelScheduledOpen(): void {
          if (!openTimeoutReference.current) {
            return;
          }

          clearTimeout(openTimeoutReference.current);
          openTimeoutReference.current = undefined;
        },
        cancelScheduledClose = function cancelScheduledClose(): void {
          if (!closeTimeoutReference.current) {
            return;
          }

          clearTimeout(closeTimeoutReference.current);
          closeTimeoutReference.current = undefined;
        },
        handleTriggerMouseEnter = function handleTriggerMouseEnter(): void {
          cancelScheduledClose();
          cancelScheduledOpen();
          openTimeoutReference.current = setTimeout(() => {
            setIsOpen(true);
          }, tagsPopoverOpenDelay);
        },
        handleMouseLeave = function handleMouseLeave(): void {
          cancelScheduledOpen();
          cancelScheduledClose();
          closeTimeoutReference.current = setTimeout(() => {
            setIsOpen(false);
          }, tagsPopoverCloseDelay);
        },
        handleMouseEnterAgain = function handleMouseEnterAgain(): void {
          cancelScheduledClose();
        },
        handleTriggerFocus = function handleTriggerFocus(): void {
          cancelScheduledOpen();
          cancelScheduledClose();
          setIsOpen(true);
        },
        handleTriggerClick = function handleTriggerClick(
          event: LockedReactMouseEvent<LockedHTMLButtonElement>,
        ): void {
          event.stopPropagation();
          cancelScheduledOpen();
          cancelScheduledClose();
          setIsOpen((current) => !current);
        },
        handleTriggerKeyDown = function handleTriggerKeyDown(
          event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
        ): void {
          if (!(event.key === "Tab" && !event.shiftKey && isOpen)) {
            return;
          }

          const firstButton =
            popoverReference.current?.querySelector<HTMLButtonElement>(
              "button",
            );

          if (!firstButton) {
            return;
          }

          event.preventDefault();
          firstButton.focus();
        },
        handlePopoverFocus = function handlePopoverFocus(): void {
          cancelScheduledClose();
        },
        handlePopoverKeyDown = function handlePopoverKeyDown(
          event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
        ): void {
          handlePopoverKeyDownEvent({
            event,
            popoverRef: popoverReference,
            setIsOpen,
            triggerRef: triggerReference,
          });
        };

      {
        const { visibleTags, hiddenTags }: TagPlan = tagPlan ?? {
          hiddenTags: [],
          visibleTags: tags,
        };
        return (
          <div className="tag-list tag-list-clip" ref={containerReference}>
            {tags.length === 0 && <span className="muted">-</span>}
            {visibleTags.map((tag) => {
              const returnValue = (
                <button
                  className={tableTagClass}
                  key={tag.id || tag.name}
                  onClick={(
                    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
                  ) => {
                    event.stopPropagation();
                    onApplyFilter(tag.name, { replace: event.shiftKey });
                  }}
                  title={tag.name}
                  type="button"
                >
                  {tag.name}
                </button>
              );
              return returnValue;
            })}
            {hiddenTags.length > 0 && (
              <span className="tag-more-wrap">
                <button
                  aria-label={`${hiddenTags.length} more tags`}
                  className={`${tableTagClass} table-tag--more`}
                  onBlur={handleMouseLeave}
                  onClick={handleTriggerClick}
                  onFocus={handleTriggerFocus}
                  onKeyDown={handleTriggerKeyDown}
                  onMouseDown={handleTriggerMouseDown}
                  onMouseEnter={handleTriggerMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  ref={triggerReference}
                  type="button"
                >
                  +{hiddenTags.length}
                </button>
                {isOpen &&
                  popoverPosition &&
                  createPortal(
                    <div
                      className="tag-popover"
                      onBlur={handleMouseLeave}
                      onFocus={handlePopoverFocus}
                      onKeyDown={handlePopoverKeyDown}
                      onMouseEnter={handleMouseEnterAgain}
                      onMouseLeave={handleMouseLeave}
                      ref={popoverReference}
                      style={{
                        left: popoverPosition.left,
                        top: popoverPosition.top,
                      }}
                    >
                      {hiddenTagButtons(hiddenTags, onApplyFilter, setIsOpen)}
                    </div>,
                    document.body,
                  )}
              </span>
            )}
          </div>
        );
      }
    }
  };

interface TagPlan {
  readonly visibleTags: readonly DomainTypes.Tag[];
  readonly hiddenTags: readonly DomainTypes.Tag[];
}

interface TagsCellProperties {
  readonly onApplyFilter: (
    tagName: string,
    options: { readonly replace: boolean },
  ) => void;
  readonly tagPlan: TagPlan | undefined;
  readonly tags: readonly DomainTypes.Tag[];
}

export default TagsCell;
