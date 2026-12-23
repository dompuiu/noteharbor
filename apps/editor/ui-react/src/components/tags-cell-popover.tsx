import type { Dispatch, JSX, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import tagsCellPositionModule from "./tags-cell-position";

const { tableTagClass } = tagsCellPositionModule,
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
  tagsCellPopoverModule = {
    handlePopoverKeyDownEvent,
    handleTriggerMouseDown,
    hiddenTagButtons,
  };

export default tagsCellPopoverModule;
