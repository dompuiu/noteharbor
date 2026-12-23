import domTypeGuards from "./dom-guards";
// Roving focus for a menu panel: Arrow Down/Up move through the items and
// Wrap at the ends, Home/End jump to the first and last. The menu is
// Portalled, so the key would otherwise bubble through the component tree
// Into the table's roving-cursor shortcuts; claiming it here keeps menu
// Navigation self-contained.
//
// `itemSelector` is the menu's item role (`menuitem`, `menuitemradio`), so
// Every menu caller shares one implementation of the traversal.

type MenuItem = LockedHTMLElement & { readonly disabled?: boolean };

// A disabled item is not a stop: native focus() refuses it, which would
// Otherwise leave the arrow key stuck on its neighbour.
const isMenuItem = function isMenuItem(element: unknown): element is MenuItem {
    return element instanceof HTMLElement;
  },
  menuItems = function menuItems(
    panel: LockedElement | undefined,
    itemSelector: string,
  ): readonly MenuItem[] {
    const items = panel?.querySelectorAll(itemSelector) ?? [],
      result: MenuItem[] = [];
    for (const item of items) {
      if (
        isMenuItem(item) &&
        item.disabled !== true &&
        item.getAttribute("aria-disabled") !== "true"
      ) {
        result.push(item);
      }
    }
    return result;
  },
  activeItemIndex = function activeItemIndex(
    items: readonly MenuItem[],
  ): number {
    const activeItem = items.find(
      (item) => domTypeGuards.requireElement(item) === document.activeElement,
    );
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
    event: LockedDOMKeyboardEvent,
    panel: LockedElement | undefined,
    itemSelector: string,
  ): void {
    const items = menuItems(panel, itemSelector),
      currentIndex = activeItemIndex(items),
      target = menuTargetIndex(event.key, currentIndex, items.length);

    if (items.length === 0 || target === undefined) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    items[(target + items.length) % items.length].focus();
  };

export default handleMenuNavigation;
