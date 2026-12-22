// The elements the browser's own Tab walk would visit, in document order.

// Keep Tab inside an open dialog. A control elsewhere on the page (a sibling
// Dialog, for instance) keeps its own Tab walk; the app behind the room is
// Inert, so focus only needs pulling back when it fell to <body> or when the
// Walk reached the room's own first/last control. `visibleOnly` keeps a
// CSS-hidden control out of the walk, for the dialogs that used to check it
// Themselves.
const FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "summary",
    "[tabindex]:not([tabindex='-1'])",
  ].join(","),
  focusableWithin = function focusableWithin(
    container: HTMLElement | undefined,
    isVisibleOnly: boolean,
  ): HTMLElement[] {
    if (!container) {
      return [];
    }

    return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
      .filter((element) => {
        const isReturnValue =
          element.closest("[hidden], [aria-hidden='true'], [inert]") ==
          undefined;
        return isReturnValue;
      })
      .filter((element) => !isVisibleOnly || element.offsetParent != undefined);
  },
  doesFocusEmptyContainer = function doesFocusEmptyContainer(
    event: KeyboardEvent,
    container: HTMLElement | undefined,
  ): boolean {
    event.preventDefault();
    container?.focus({ preventScroll: true });
    return true;
  },
  doesFocusTarget = function doesFocusTarget(
    event: KeyboardEvent,
    target: HTMLElement | undefined,
  ): boolean {
    if (!target) {
      return false;
    }
    event.preventDefault();
    target.focus({ preventScroll: true });
    return true;
  },
  wrapTarget = function wrapTarget(
    event: KeyboardEvent,
    container: HTMLElement | undefined,
    focusable: HTMLElement[],
  ): HTMLElement | undefined {
    const active = document.activeElement,
      isAtRoom = active === container,
      inside =
        isAtRoom || (active instanceof Node && container?.contains(active));

    if (!inside && active !== document.body) {
      return undefined;
    }

    {
      const first = focusable[0],
        last = focusable.at(-1),
        backward = event.shiftKey && (isAtRoom || !inside || active === first);

      if (backward) {
        return last;
      }
      if (!event.shiftKey && (isAtRoom || !inside || active === last)) {
        return first;
      }
      return undefined;
    }
  },
  doesTrapTabKey = function doesTrapTabKey(
    event: KeyboardEvent,
    container: HTMLElement | undefined,
    { visibleOnly = false }: { visibleOnly?: boolean } = {},
  ): boolean {
    if (event.key !== "Tab") {
      return false;
    }

    const focusable = focusableWithin(container, visibleOnly),
      target = wrapTarget(event, container, focusable);
    if (focusable.length === 0) {
      return doesFocusEmptyContainer(event, container);
    }

    return doesFocusTarget(event, target);
  };

export default doesTrapTabKey;
