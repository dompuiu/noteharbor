import type { Dispatch, JSX, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import tagsCellPositionModule from "./tags-cell-position";

interface PopoverKeyboardOptions {
  readonly event: LockedReactKeyboardEvent<LockedHTMLDivElement>;
  readonly popoverRef: { readonly current: LockedHTMLDivElement | null };
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly triggerRef: { readonly current: LockedHTMLButtonElement | null };
}

interface HiddenTagButtonProperties {
  readonly onApplyFilter: (
    tagName: string,
    options: { readonly replace: boolean },
  ) => void;
  readonly setIsOpen: (isValue: boolean) => void;
  readonly tag: DomainTypes.Tag;
}

type HiddenTagButtonRenderer = (tag: DomainTypes.Tag) => JSX.Element;

const { tableTagClass } = tagsCellPositionModule,
  isPopoverTabEdge = function isPopoverTabEdge(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    popover: LockedHTMLDivElement | null,
  ): boolean {
    const buttons = [
        ...(popover?.querySelectorAll<HTMLButtonElement>("button") ?? []),
      ],
      isAtLast = !event.shiftKey && document.activeElement === buttons.at(-1),
      atFirst = event.shiftKey && document.activeElement === buttons[0];
    return isAtLast || atFirst;
  },
  handlePopoverTabKey = function handlePopoverTabKey(
    options: PopoverKeyboardOptions,
  ): void {
    if (!isPopoverTabEdge(options.event, options.popoverRef.current)) {
      return;
    }
    options.event.preventDefault();
    options.setIsOpen(false);
    options.triggerRef.current?.focus();
  },
  createHiddenTagClickHandler = function createHiddenTagClickHandler(
    properties: HiddenTagButtonProperties,
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return function handleHiddenTagClick(
      event: LockedReactMouseEvent<LockedHTMLButtonElement>,
    ): void {
      event.stopPropagation();
      properties.onApplyFilter(properties.tag.name, {
        replace: event.shiftKey,
      });
      properties.setIsOpen(false);
    };
  },
  HiddenTagButton = function HiddenTagButton(
    properties: HiddenTagButtonProperties,
  ): JSX.Element {
    return (
      <button
        className={tableTagClass}
        onClick={createHiddenTagClickHandler(properties)}
        title={properties.tag.name}
        type="button"
      >
        {properties.tag.name}
      </button>
    );
  },
  createHiddenTagButtonRenderer = function createHiddenTagButtonRenderer(
    onApplyFilter: (
      tagName: string,
      options: { readonly replace: boolean },
    ) => void,
    setIsOpen: (isValue: boolean) => void,
  ): HiddenTagButtonRenderer {
    return function renderHiddenTagButton(tag: DomainTypes.Tag): JSX.Element {
      return (
        <HiddenTagButton
          key={tag.id || tag.name}
          onApplyFilter={onApplyFilter}
          setIsOpen={setIsOpen}
          tag={tag}
        />
      );
    };
  },
  hiddenTagButtons = function hiddenTagButtons(
    hiddenTags: readonly DomainTypes.Tag[],
    onApplyFilter: (
      tagName: string,
      options: { readonly replace: boolean },
    ) => void,
    setIsOpen: (isValue: boolean) => void,
  ): JSX.Element[] {
    return hiddenTags.map(
      createHiddenTagButtonRenderer(onApplyFilter, setIsOpen),
    );
  },
  handlePopoverKeyDownEvent = function handlePopoverKeyDownEvent(
    options: PopoverKeyboardOptions,
  ): void {
    if (options.event.key === "Escape") {
      options.event.stopPropagation();
      options.setIsOpen(false);
      options.triggerRef.current?.focus();
      return;
    }
    if (options.event.key === "Tab") {
      handlePopoverTabKey(options);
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
  tagsCellPopoverModule = {
    handlePopoverKeyDownEvent,
    handleTriggerMouseDown,
    hiddenTagButtons,
  };

export default tagsCellPopoverModule;
