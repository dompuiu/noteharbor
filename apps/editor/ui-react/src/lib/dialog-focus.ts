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
    visibleOnly: boolean,
  ): HTMLElement[] {
    if (!container) {
      return [];
    }

    return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
      .filter(
        (element) =>
          element.closest("[hidden], [aria-hidden='true'], [inert]") ==
          undefined,
      )
      .filter((element) => !visibleOnly || element.offsetParent != undefined);
  },
  focusEmptyContainer = function focusEmptyContainer(
    event: KeyboardEvent,
    container: HTMLElement | undefined,
  ): boolean {
    event.preventDefault();
    container?.focus({ preventScroll: true });
    return true;
  },
  focusTarget = function focusTarget(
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
      first = focusable[0],
      last = focusable.at(-1),
      atRoom = active === container,
      inside =
        atRoom || (active instanceof Node && container?.contains(active)),
      backward = event.shiftKey && (atRoom || !inside || active === first),
      forward = !event.shiftKey && (atRoom || !inside || active === last);

    if (!inside && active !== document.body) {
      return undefined;
    }
    if (backward) {
      return last;
    }
    if (forward) {
      return first;
    }
    return undefined;
  },
  trapTabKey = function trapTabKey(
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
      return focusEmptyContainer(event, container);
    }

    return focusTarget(event, target);
  };

export default trapTabKey;
