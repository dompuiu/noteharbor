// Roving focus for a menu panel: Arrow Down/Up move through the items and
// Wrap at the ends, Home/End jump to the first and last. The menu is
// Portalled, so the key would otherwise bubble through the component tree
// Into the table's roving-cursor shortcuts; claiming it here keeps menu
// Navigation self-contained.
//
// `itemSelector` is the menu's item role (`menuitem`, `menuitemradio`), so
// Every menu caller shares one implementation of the traversal.

type MenuItem = HTMLElement & { disabled?: boolean };

export const handleMenuNavigation = function handleMenuNavigation(
  event: KeyboardEvent,
  panel: Element | null | undefined,
  itemSelector: string,
): void {
  // A disabled item is not a stop: native focus() refuses it, which would
  // Otherwise leave the arrow key stuck on its neighbour.
  const items = [
    ...(panel?.querySelectorAll<MenuItem>(itemSelector) ?? []),
  ].filter(
    (item) => !item.disabled && item.getAttribute("aria-disabled") !== "true",
  );

  if (items.length === 0) {
    return;
  }

  {
    const activeItem = items.find((item) => item === document.activeElement);
    let currentIndex, target: number;
    if (activeItem) {
      currentIndex = items.indexOf(activeItem);
    } else {
      currentIndex = -1;
    }

    switch (event.key) {
      case "ArrowDown": {
        target = currentIndex + 1;
        break;
      }
      case "ArrowUp": {
        target = currentIndex - 1;
        break;
      }
      case "Home": {
        target = 0;
        break;
      }
      case "End": {
        target = items.length - 1;
        break;
      }
      default: {
        return;
      }
    }

    event.preventDefault();
    event.stopPropagation();
    items[(target + items.length) % items.length].focus();
  }
};
