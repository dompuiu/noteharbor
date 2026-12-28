import domTypeGuards from "./dom-guards";

type MenuEntry = LockedHTMLElement & { readonly disabled?: boolean };

const isMenuEntry = function isMenuEntry(value: unknown): value is MenuEntry {
    return value instanceof HTMLElement;
  },
  collectMenuEntries = function collectMenuEntries(
    panel: LockedElement | undefined,
    selector: string,
  ): readonly MenuEntry[] {
    const entries: MenuEntry[] = [];
    if (!panel) {
      return entries;
    }

    for (const candidate of panel.querySelectorAll(selector)) {
      if (
        isMenuEntry(candidate) &&
        candidate.disabled !== true &&
        candidate.getAttribute("aria-disabled") !== "true"
      ) {
        entries.push(candidate);
      }
    }
    return entries;
  },
  focusedIndex = function focusedIndex(entries: readonly MenuEntry[]): number {
    const focused = entries.findIndex(
      (entry) => domTypeGuards.requireElement(entry) === document.activeElement,
    );
    return focused;
  },
  nextEntryIndex = function nextEntryIndex(
    key: string,
    current: number,
    total: number,
  ): number | undefined {
    if (key === "ArrowDown") {
      return current + 1;
    }
    if (key === "ArrowUp") {
      return current - 1;
    }
    if (key === "Home") {
      return 0;
    }
    if (key === "End") {
      return total - 1;
    }
    return undefined;
  },
  moveMenuFocus = function moveMenuFocus(
    event: LockedDOMKeyboardEvent,
    panel: LockedElement | undefined,
    selector: string,
  ): void {
    const entries = collectMenuEntries(panel, selector),
      targetIndex = nextEntryIndex(
        event.key,
        focusedIndex(entries),
        entries.length,
      );

    if (entries.length === 0 || targetIndex === undefined) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    entries[(targetIndex + entries.length) % entries.length].focus();
  };

export default moveMenuFocus;
