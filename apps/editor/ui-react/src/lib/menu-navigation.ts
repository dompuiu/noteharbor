// Roving focus for a menu panel: Arrow Down/Up move through the items and
// Wrap at the ends, Home/End jump to the first and last. The menu is
// Portalled, so the key would otherwise bubble through the component tree
// Into the table's roving-cursor shortcuts; claiming it here keeps menu
// Navigation self-contained.
//
// `itemSelector` is the menu's item role (`menuitem`, `menuitemradio`), so
// Every menu caller shares one implementation of the traversal.

type MenuItem = HTMLElement & { disabled?: boolean };

// A disabled item is not a stop: native focus() refuses it, which would
// Otherwise leave the arrow key stuck on its neighbour.
const menuItems = function menuItems(
    panel: Element | undefined,
    itemSelector: string,
  ): MenuItem[] {
    const items = panel?.querySelectorAll<MenuItem>(itemSelector) ?? [];
    return [...items].filter(
      (item) => !item.disabled && item.getAttribute("aria-disabled") !== "true",
    );
  },
  activeItemIndex = function activeItemIndex(items: MenuItem[]): number {
    const activeItem = items.find((item) => item === document.activeElement);
    if (activeItem) {
      return items.indexOf(activeItem);
    }
    return -1;
  },
  menuTargetIndex = function menuTargetIndex(
    key: string,
    currentIndex: number,
    itemCount: number,
  ): number | undefined {
    if (key === "ArrowDown") {
      return currentIndex + 1;
    }
    if (key === "ArrowUp") {
      return currentIndex - 1;
    }
    if (key === "Home") {
      return 0;
    }
    if (key === "End") {
      return itemCount - 1;
    }
    return undefined;
  },
  handleMenuNavigation = function handleMenuNavigation(
    event: KeyboardEvent,
    panel: Element | undefined,
    itemSelector: string,
  ): void {
    const items = menuItems(panel, itemSelector),
      currentIndex = activeItemIndex(items),
      target = menuTargetIndex(event.key, currentIndex, items.length);

    if (items.length === 0) {
      return;
    }

    if (target === undefined) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    items[(target + items.length) % items.length].focus();
  };

export default handleMenuNavigation;
