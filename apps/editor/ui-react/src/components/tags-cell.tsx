import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import { createPortal } from "react-dom";
import tagChipPlanModule from "../lib/tag-chip-plan";

interface PopoverPosition {
  left: number;
  top: number;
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
    bounds: DOMRect,
    height: number,
  ) {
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
    popoverHeightRef: { current: number | undefined };
    popoverPosition: PopoverPosition | undefined;
    popoverRef: { current: HTMLDivElement | null };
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
    measuredHeight: number;
    setPopoverPosition: Dispatch<SetStateAction<PopoverPosition | undefined>>;
    trigger: HTMLButtonElement;
  }) {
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
    measuredHeight: number;
    setPopoverPosition: Dispatch<SetStateAction<PopoverPosition | undefined>>;
    triggerRef: { current: HTMLButtonElement | null };
  }) {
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
    isOpen: boolean;
    popoverHeightRef: { current: number | undefined };
    popoverPosition: PopoverPosition | undefined;
    popoverRef: { current: HTMLDivElement | null };
    setPopoverPosition: Dispatch<SetStateAction<PopoverPosition | undefined>>;
    triggerRef: { current: HTMLButtonElement | null };
  }) {
    if (!isOpen) {
      return;
    }
    const measuredHeight = measuredPopoverHeight({
      popoverHeightRef,
      popoverPosition,
      popoverRef,
    });
    if (measuredHeight == undefined) {
      return;
    }
    popoverHeightRef.current = measuredHeight;
    applyPopoverAtTrigger({ measuredHeight, setPopoverPosition, triggerRef });
  },
  handlePopoverTabKey = function handlePopoverTabKey({
    event,
    popoverRef,
    setIsOpen,
    triggerRef,
  }: {
    event: React.KeyboardEvent<HTMLDivElement>;
    popoverRef: { current: HTMLDivElement | null };
    setIsOpen: Dispatch<SetStateAction<boolean>>;
    triggerRef: { current: HTMLButtonElement | null };
  }) {
    const buttons = [
        ...(popoverRef.current?.querySelectorAll<HTMLButtonElement>("button") ??
          []),
      ],
      atLast = !event.shiftKey && document.activeElement === buttons.at(-1),
      atFirst = event.shiftKey && document.activeElement === buttons[0];
    if (!(atLast || atFirst)) {
      return;
    }

    event.preventDefault();
    setIsOpen(false);
    triggerRef.current?.focus();
  },
  hiddenTagButtons = function hiddenTagButtons(
    hiddenTags: DomainTypes.Tag[],
    onApplyFilter: (tagName: string, options: { replace: boolean }) => void,
    setIsOpen: (value: boolean) => void,
  ) {
    return hiddenTags.map((tag) => (
      <button
        className={tableTagClass}
        key={tag.id || tag.name}
        onClick={(event) => {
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
    ));
  },
  handlePopoverKeyDownEvent = function handlePopoverKeyDownEvent({
    event,
    popoverRef,
    setIsOpen,
    triggerRef,
  }: {
    event: React.KeyboardEvent<HTMLDivElement>;
    popoverRef: { current: HTMLDivElement | null };
    setIsOpen: Dispatch<SetStateAction<boolean>>;
    triggerRef: { current: HTMLButtonElement | null };
  }) {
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
  TagsCell = function TagsCell({
    onApplyFilter,
    tagPlan,
    tags,
  }: TagsCellProps) {
    const containerRef = useRef<HTMLDivElement | null>(null),
      triggerRef = useRef<HTMLButtonElement | null>(null),
      popoverRef = useRef<HTMLDivElement | null>(null),
      openTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      [isOpen, setIsOpen] = useState(false),
      [popoverPosition, setPopoverPosition] = useState<
        | {
            top: number;
            left: number;
          }
        | undefined
      >(undefined),
      popoverHeightRef = useRef<number | undefined>(undefined);

    useEffect(() => {
      if (!isOpen) {
        popoverHeightRef.current = undefined;
        return;
      }

      const updatePosition = function updatePosition() {
        const trigger = triggerRef.current;

        if (!trigger) {
          setIsOpen(false);
          return;
        }

        {
          const bounds = trigger.getBoundingClientRect(),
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
      window.addEventListener("scroll", updatePosition, { capture: true });
      window.addEventListener("resize", updatePosition);

      return () => {
        window.removeEventListener("scroll", updatePosition, true);
        window.removeEventListener("resize", updatePosition);
      };
    }, [isOpen]);

    // The first pass above has to guess the popover's height, since it hasn't
    // Rendered yet. Once it has, re-derive `top` from its actual height so a
    // Short tag list doesn't get positioned as if it were the max height.
    useLayoutEffect(() => {
      repositionPopover({
        isOpen,
        popoverHeightRef,
        popoverPosition,
        popoverRef,
        setPopoverPosition,
        triggerRef,
      });
    }, [isOpen, popoverPosition]);

    useEffect(
      () => () => {
        if (openTimeoutRef.current) {
          clearTimeout(openTimeoutRef.current);
        }

        if (closeTimeoutRef.current) {
          clearTimeout(closeTimeoutRef.current);
        }
      },
      [],
    );

    {
      const cancelScheduledOpen = function cancelScheduledOpen() {
          if (!openTimeoutRef.current) {
            return;
          }

          clearTimeout(openTimeoutRef.current);
          openTimeoutRef.current = undefined;
        },
        cancelScheduledClose = function cancelScheduledClose() {
          if (!closeTimeoutRef.current) {
            return;
          }

          clearTimeout(closeTimeoutRef.current);
          closeTimeoutRef.current = undefined;
        },
        handleTriggerMouseEnter = function handleTriggerMouseEnter() {
          cancelScheduledClose();
          cancelScheduledOpen();
          openTimeoutRef.current = setTimeout(() => {
            setIsOpen(true);
          }, tagsPopoverOpenDelay);
        },
        handleMouseLeave = function handleMouseLeave() {
          cancelScheduledOpen();
          cancelScheduledClose();
          closeTimeoutRef.current = setTimeout(() => {
            setIsOpen(false);
          }, tagsPopoverCloseDelay);
        },
        handleMouseEnterAgain = function handleMouseEnterAgain() {
          cancelScheduledClose();
        },
        handleTriggerFocus = function handleTriggerFocus() {
          cancelScheduledOpen();
          cancelScheduledClose();
          setIsOpen(true);
        },
        handleTriggerMouseDown = function handleTriggerMouseDown(
          event: React.MouseEvent<HTMLButtonElement>,
        ) {
          // Clicking an unfocused button fires a native focus event before click.
          // Without this, handleTriggerFocus's setIsOpen(true) and this same
          // Click's toggle in handleTriggerClick cancel each other out.
          event.preventDefault();
        },
        handleTriggerClick = function handleTriggerClick(
          event: React.MouseEvent<HTMLButtonElement>,
        ) {
          event.stopPropagation();
          cancelScheduledOpen();
          cancelScheduledClose();
          setIsOpen((current) => !current);
        },
        handleTriggerKeyDown = function handleTriggerKeyDown(
          event: React.KeyboardEvent<HTMLButtonElement>,
        ) {
          if (!(event.key === "Tab" && !event.shiftKey && isOpen)) {
            return;
          }

          const firstButton =
            popoverRef.current?.querySelector<HTMLButtonElement>("button");

          if (!firstButton) {
            return;
          }

          event.preventDefault();
          firstButton.focus();
        },
        handlePopoverFocus = function handlePopoverFocus() {
          cancelScheduledClose();
        },
        handlePopoverKeyDown = function handlePopoverKeyDown(
          event: React.KeyboardEvent<HTMLDivElement>,
        ) {
          handlePopoverKeyDownEvent({
            event,
            popoverRef,
            setIsOpen,
            triggerRef,
          });
        };

      {
        const { visibleTags, hiddenTags }: TagPlan = tagPlan ?? {
          hiddenTags: [],
          visibleTags: tags,
        };
        return (
          <div className="tag-list tag-list-clip" ref={containerRef}>
            {tags.length === 0 && <span className="muted">-</span>}
            {visibleTags.map((tag) => (
              <button
                className={tableTagClass}
                key={tag.id || tag.name}
                onClick={(event) => {
                  event.stopPropagation();
                  onApplyFilter(tag.name, { replace: event.shiftKey });
                }}
                title={tag.name}
                type="button"
              >
                {tag.name}
              </button>
            ))}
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
                  ref={triggerRef}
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
                      ref={popoverRef}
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
  visibleTags: DomainTypes.Tag[];
  hiddenTags: DomainTypes.Tag[];
}

interface TagsCellProps {
  onApplyFilter: (tagName: string, options: { replace: boolean }) => void;
  tagPlan: TagPlan | undefined;
  tags: DomainTypes.Tag[];
}

export default TagsCell;
