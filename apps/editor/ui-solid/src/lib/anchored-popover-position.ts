// Gap between the anchor button and the floating menu, and the margin the
// Menu keeps from the viewport edges when it flips or slides into view.
const menuOffset = 6,
  viewportMargin = 12,
  popoverTop = function popoverTop(
    buttonRect: LockedDOMRect,
    menuRect: LockedDOMRect,
  ): number {
    const preferredTop = buttonRect.bottom + menuOffset,
      flippedTop = Math.max(
        viewportMargin,
        buttonRect.top - menuRect.height - menuOffset,
      ),
      viewportBottom = window.innerHeight - viewportMargin;
    if (preferredTop + menuRect.height > viewportBottom) {
      return flippedTop;
    }
    return preferredTop;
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
    const minLeft = Math.max(viewportMargin, desiredLeft),
      maxLeft = Math.max(
        viewportMargin,
        window.innerWidth - menuRect.width - viewportMargin,
      );
    return Math.min(minLeft, maxLeft);
  },
  positionPopover = function positionPopover(
    button: LockedHTMLButtonElement,
    menu: LockedHTMLDivElement,
    align: "start" | "end",
  ): PopoverPosition {
    const buttonRect = button.getBoundingClientRect(),
      menuRect = menu.getBoundingClientRect(),
      left = popoverLeft(buttonRect, menuRect, align),
      top = popoverTop(buttonRect, menuRect);
    return { left, top };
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
