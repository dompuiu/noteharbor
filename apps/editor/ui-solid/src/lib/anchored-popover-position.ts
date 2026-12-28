// Gap between the anchor button and the floating menu, and the margin the
// Menu keeps from the viewport edges when it flips or slides into view.
const menuOffset = 6,
  viewportMargin = 12,
  popoverTop = function popoverTop(
    buttonRect: LockedDOMRect,
    menuRect: LockedDOMRect,
  ): number {
    let top = buttonRect.bottom + menuOffset;

    if (top + menuRect.height > window.innerHeight - viewportMargin) {
      top = Math.max(
        viewportMargin,
        buttonRect.top - menuRect.height - menuOffset,
      );
    }

    return top;
  },
  popoverLeft = function popoverLeft(
    buttonRect: LockedDOMRect,
    menuRect: LockedDOMRect,
    align: "start" | "end",
  ): number {
    let desiredLeft = buttonRect.left;

    if (align === "end") {
      desiredLeft = buttonRect.right - menuRect.width;
    }

    return Math.min(
      Math.max(viewportMargin, desiredLeft),
      Math.max(
        viewportMargin,
        window.innerWidth - menuRect.width - viewportMargin,
      ),
    );
  },
  positionPopover = function positionPopover(
    button: LockedHTMLButtonElement,
    menu: LockedHTMLDivElement,
    align: "start" | "end",
  ): PopoverPosition {
    const buttonRect = button.getBoundingClientRect(),
      menuRect = menu.getBoundingClientRect();

    return {
      left: popoverLeft(buttonRect, menuRect, align),
      top: popoverTop(buttonRect, menuRect),
    };
  },
  positionWhenOpen = function positionWhenOpen(
    isOpen: boolean,
    position: PopoverPosition | undefined,
  ): PopoverPosition | undefined {
    if (isOpen) {
      return position;
    }

    return undefined;
  },
  anchoredPopoverPositionModule = {
    positionPopover,
    positionWhenOpen,
  };

interface PopoverPosition {
  readonly left: number;
  readonly top: number;
}

export default anchoredPopoverPositionModule;
