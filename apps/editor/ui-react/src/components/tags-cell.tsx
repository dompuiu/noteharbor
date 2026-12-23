import { type JSX, useEffect, useLayoutEffect, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import { createPortal } from "react-dom";
import tagsCellPopoverModule from "./tags-cell-popover";
import tagsCellPositionModule from "./tags-cell-position";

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

const { handlePopoverKeyDownEvent, handleTriggerMouseDown, hiddenTagButtons } =
    tagsCellPopoverModule,
  {
    observePopoverPosition,
    repositionPopover,
    tableTagClass,
    tagsPopoverCloseDelay,
    tagsPopoverOpenDelay,
  } = tagsCellPositionModule,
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

export default TagsCell;
