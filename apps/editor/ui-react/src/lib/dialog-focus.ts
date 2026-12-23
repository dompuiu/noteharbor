import domTypeGuards from "./dom-guards";
// The elements the browser's own Tab walk would visit, in document order.

// Keep Tab isInside an open dialog. A control elsewhere on the page (a sibling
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
    container: LockedHTMLElement | undefined,
    isVisibleOnly: boolean,
  ): readonly HTMLElement[] {
    if (!container) {
      return [];
    }

    const focusable: HTMLElement[] = [];

    for (const element of container.querySelectorAll<HTMLElement>(
      FOCUSABLE_SELECTOR,
    )) {
      if (
        element.closest("[hidden], [aria-hidden='true'], [inert]") ==
          undefined &&
        (!isVisibleOnly || element.offsetParent != undefined)
      ) {
        focusable.push(element);
      }
    }

    return focusable;
  },
  doesFocusEmptyContainer = function doesFocusEmptyContainer(
    event: LockedDOMKeyboardEvent,
    container: LockedHTMLElement | undefined,
  ): boolean {
    event.preventDefault();
    container?.focus({ preventScroll: true });
    return true;
  },
  doesFocusTarget = function doesFocusTarget(
    event: LockedDOMKeyboardEvent,
    target: LockedHTMLElement | undefined,
  ): boolean {
    if (!target) {
      return false;
    }
    event.preventDefault();
    target.focus({ preventScroll: true });
    return true;
  },
  wrapTarget = function wrapTarget(
    event: LockedDOMKeyboardEvent,
    container: LockedHTMLElement | undefined,
    focusable: readonly LockedHTMLElement[],
  ): LockedHTMLElement | undefined {
    const active = document.activeElement,
      isAtRoom =
        container !== undefined &&
        active === domTypeGuards.requireElement(container),
      isInside =
        isAtRoom ||
        (active instanceof Node && container?.contains(active) === true);

    if (!isInside && active !== document.body) {
      return undefined;
    }

    {
      const first = focusable.at(0),
        last = focusable.at(-1),
        backward =
          event.shiftKey &&
          (isAtRoom ||
            !isInside ||
            (first !== undefined &&
              active === domTypeGuards.requireElement(first)));

      if (backward) {
        return last;
      }
      if (
        !event.shiftKey &&
        (isAtRoom ||
          !isInside ||
          (last !== undefined && active === domTypeGuards.requireElement(last)))
      ) {
        return first;
      }
      return undefined;
    }
  },
  doesTrapTabKey = function doesTrapTabKey(
    event: LockedDOMKeyboardEvent,
    container: LockedHTMLElement | undefined,
    { visibleOnly = false }: { readonly visibleOnly?: boolean } = {},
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
