/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function -- Tags cell owns chip row, delayed hover popover, keyboard hand-off and one portal. */
import { For, Show, createEffect, createSignal, onCleanup } from "solid-js";
import { type JSX, Portal } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import chooser from "../lib/choose-lazy";
import domTypeGuards from "../lib/dom-guards";
import tagChipPlanModule from "../lib/tag-chip-plan";

interface TagPlan {
  readonly hiddenTags: readonly DomainTypes.Tag[];
  readonly visibleTags: readonly DomainTypes.Tag[];
}

interface TagsCellProperties {
  readonly onApplyFilter: (
    tagName: string,
    options: { readonly replace: boolean },
  ) => void;
  readonly tagPlan: TagPlan | undefined;
  readonly tags: readonly DomainTypes.Tag[];
}

interface PopoverPosition {
  readonly left: number;
  readonly top: number;
}

const { tableTagClass } = tagChipPlanModule,
  POPOVER_WIDTH = 280,
  POPOVER_MAX_HEIGHT = 320,
  POPOVER_GAP = 6,
  POPOVER_EDGE = 8,
  OPEN_DELAY_MS = 300,
  CLOSE_DELAY_MS = 150,
  computePosition = function computePosition(
    trigger: LockedHTMLButtonElement,
    height: number,
  ): PopoverPosition {
    const bounds = trigger.getBoundingClientRect(),
      maxLeft = window.innerWidth - POPOVER_WIDTH - POPOVER_EDGE,
      left = Math.max(POPOVER_EDGE, Math.min(bounds.left, maxLeft)),
      spaceBelow = window.innerHeight - bounds.bottom - POPOVER_GAP,
      spaceAbove = bounds.top - POPOVER_GAP;
    if (spaceBelow >= height || spaceBelow >= spaceAbove) {
      return {
        left,
        top: Math.min(
          bounds.bottom + POPOVER_GAP,
          window.innerHeight - height - POPOVER_EDGE,
        ),
      };
    }
    return {
      left,
      top: Math.max(POPOVER_EDGE, bounds.top - height - POPOVER_GAP),
    };
  },
  popoverCoordinate = function popoverCoordinate(
    position: PopoverPosition | undefined,
    coordinate: "left" | "top",
  ): string | undefined {
    if (position === undefined) {
      return undefined;
    }
    if (coordinate === "left") {
      return `${String(position.left)}px`;
    }
    return `${String(position.top)}px`;
  },
  createResizeObserver = function createResizeObserver(
    callback: ResizeObserverCallback,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    return new ResizeObserver(callback);
  },
  handleTriggerMouseDown = function handleTriggerMouseDown(
    event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
  },
  hiddenTriggerText = function hiddenTriggerText(hiddenCount: number): string {
    return `+${String(hiddenCount)}`;
  },
  TagsMoreControl = function TagsMoreControl(properties: {
    readonly hiddenTags: () => readonly DomainTypes.Tag[];
    readonly onApplyFilter: TagsCellProperties["onApplyFilter"];
  }): JSX.Element {
    const [isOpen, setIsOpen] = createSignal(false),
      [position, setPosition] = createSignal<PopoverPosition | undefined>(),
      triggerReference: LockedReferenceObject<
        LockedHTMLButtonElement | undefined
      > = {
        current: undefined,
      },
      popoverReference: LockedReferenceObject<
        LockedHTMLDivElement | undefined
      > = {
        current: undefined,
      },
      timers: {
        open?: ReturnType<typeof setTimeout>;
        close?: ReturnType<typeof setTimeout>;
      } = {},
      clearTimer = function clearTimer(which: "open" | "close"): void {
        const timer = timers[which];
        if (timer === undefined) {
          return;
        }
        clearTimeout(timer);
        timers[which] = undefined;
      },
      scheduleOpen = function scheduleOpen(): void {
        clearTimer("close");
        clearTimer("open");
        timers.open = setTimeout(() => {
          setIsOpen(true);
        }, OPEN_DELAY_MS);
      },
      scheduleClose = function scheduleClose(): void {
        clearTimer("open");
        clearTimer("close");
        timers.close = setTimeout(() => {
          setIsOpen(false);
        }, CLOSE_DELAY_MS);
      },
      updatePosition = function updatePosition(): void {
        const trigger = triggerReference.current;
        if (!trigger) {
          setIsOpen(false);
          return;
        }
        setPosition(
          computePosition(
            trigger,
            Math.min(POPOVER_MAX_HEIGHT, window.innerHeight - POPOVER_EDGE * 2),
          ),
        );
      },
      isPopoverOpen = function isPopoverOpen(): boolean {
        return isOpen() && position() !== undefined;
      },
      handleTriggerFocus = function handleTriggerFocus(): void {
        clearTimer("open");
        clearTimer("close");
        setIsOpen(true);
      },
      handleTriggerBlur = function handleTriggerBlur(): void {
        scheduleClose();
      },
      handleTriggerClick = function handleTriggerClick(
        event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
      ): void {
        event.stopPropagation();
        clearTimer("open");
        clearTimer("close");
        setIsOpen((current) => !current);
      },
      handleTriggerKeyDown = function handleTriggerKeyDown(
        event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
      ): void {
        if (event.key !== "Tab" || event.shiftKey || !isPopoverOpen()) {
          return;
        }
        const firstButton =
          popoverReference.current?.querySelector<HTMLButtonElement>("button");
        if (!firstButton) {
          return;
        }
        event.preventDefault();
        firstButton.focus();
      },
      handlePopoverTab = function handlePopoverTab(
        event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
      ): void {
        const buttons = [
            ...(popoverReference.current?.querySelectorAll<HTMLButtonElement>(
              "button",
            ) ?? []),
          ],
          isAtLast =
            !event.shiftKey && document.activeElement === buttons.at(-1),
          isAtFirst = event.shiftKey && document.activeElement === buttons[0];
        if (!isAtLast && !isAtFirst) {
          return;
        }
        event.preventDefault();
        setIsOpen(false);
        triggerReference.current?.focus();
      },
      handlePopoverKeyDown = function handlePopoverKeyDown(
        event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
      ): void {
        if (event.key === "Escape") {
          event.stopPropagation();
          setIsOpen(false);
          triggerReference.current?.focus();
          return;
        }
        if (event.key !== "Tab") {
          return;
        }
        handlePopoverTab(event);
      };

    createEffect(
      () => isOpen(),
      (open): (() => void) | undefined => {
        if (!open) {
          return undefined;
        }
        updatePosition();
        const reposition = function reposition(): void {
            updatePosition();
          },
          observer = createResizeObserver(reposition),
          trigger = triggerReference.current;
        window.addEventListener("resize", reposition);
        window.addEventListener("scroll", reposition, { capture: true });
        if (observer && trigger) {
          observer.observe(domTypeGuards.requireElement(trigger));
        }
        return (): void => {
          observer?.disconnect();
          window.removeEventListener("resize", reposition);
          window.removeEventListener("scroll", reposition, true);
        };
      },
    );

    onCleanup(() => {
      clearTimer("open");
      clearTimer("close");
    });

    createEffect(
      () => isPopoverOpen(),
      (open): (() => void) | undefined => {
        if (!open) {
          return undefined;
        }
        const popover = popoverReference.current,
          observer = createResizeObserver((): void => {
            const currentPopover = popoverReference.current,
              trigger = triggerReference.current,
              measured = currentPopover?.getBoundingClientRect().height ?? 0;
            if (!currentPopover || !trigger || !isPopoverOpen()) {
              return;
            }
            if (measured > 0) {
              setPosition(computePosition(trigger, measured));
            }
          });
        if (!popover || observer === undefined) {
          return undefined;
        }
        observer.observe(domTypeGuards.requireElement(popover));
        return (): void => {
          observer.disconnect();
        };
      },
    );
    return (
      <span class="tag-more-wrap">
        <button
          aria-label={`${String(properties.hiddenTags().length)} more tags`}
          class={`${tableTagClass} table-tag--more`}
          onBlur={handleTriggerBlur}
          onClick={handleTriggerClick}
          onFocus={handleTriggerFocus}
          onKeyDown={handleTriggerKeyDown}
          onMouseDown={handleTriggerMouseDown}
          onMouseEnter={scheduleOpen}
          onMouseLeave={scheduleClose}
          ref={(element: LockedHTMLButtonElement | null): void => {
            triggerReference.current = element ?? undefined;
          }}
          type="button"
        >
          {hiddenTriggerText(properties.hiddenTags().length)}
        </button>
        <Show when={isPopoverOpen()}>
          <Portal mount={document.body}>
            <div
              class="tag-popover"
              onBlur={scheduleClose}
              onFocus={(): void => {
                clearTimer("close");
              }}
              onKeyDown={handlePopoverKeyDown}
              onMouseEnter={(): void => {
                clearTimer("close");
              }}
              onMouseLeave={scheduleClose}
              ref={(element: LockedHTMLDivElement | null): void => {
                popoverReference.current = element ?? undefined;
              }}
              style={{
                left: popoverCoordinate(position(), "left"),
                top: popoverCoordinate(position(), "top"),
              }}
            >
              <For
                each={properties.hiddenTags()}
                keyed={(tag) => tag.id || tag.name}
              >
                {(tag) => {
                  const hiddenTag = (
                    <button
                      class={tableTagClass}
                      onClick={(
                        event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
                      ): void => {
                        event.stopPropagation();
                        properties.onApplyFilter(tag().name, {
                          replace: event.shiftKey,
                        });
                        setIsOpen(false);
                      }}
                      title={tag().name}
                      type="button"
                    >
                      {tag().name}
                    </button>
                  );
                  return hiddenTag;
                }}
              </For>
            </div>
          </Portal>
        </Show>
      </span>
    );
  },
  TagsCell = function TagsCell(properties: TagsCellProperties): JSX.Element {
    const plan = function plan(): TagPlan {
      return chooser(
        properties.tagPlan !== undefined,
        () => properties.tagPlan ?? { hiddenTags: [], visibleTags: [] },
        () => ({ hiddenTags: [], visibleTags: properties.tags }),
      );
    };
    return (
      <div class="tag-list tag-list-clip">
        <Show when={properties.tags.length === 0}>
          <span class="muted">-</span>
        </Show>
        <For each={plan().visibleTags} keyed={(tag) => tag.id || tag.name}>
          {(tag) => {
            const visibleTag = (
              <button
                class={tableTagClass}
                onClick={(
                  event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
                ): void => {
                  event.stopPropagation();
                  properties.onApplyFilter(tag().name, {
                    replace: event.shiftKey,
                  });
                }}
                title={tag().name}
                type="button"
              >
                {tag().name}
              </button>
            );
            return visibleTag;
          }}
        </For>
        <Show when={plan().hiddenTags.length > 0}>
          <TagsMoreControl
            hiddenTags={() => plan().hiddenTags}
            onApplyFilter={properties.onApplyFilter}
          />
        </Show>
      </div>
    );
  };

export default TagsCell;
