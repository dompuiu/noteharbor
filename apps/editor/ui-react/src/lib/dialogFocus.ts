// The elements the browser's own Tab walk would visit, in document order.
let FOCUSABLE_SELECTOR = [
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
  };

// Keep Tab inside an open dialog. A control elsewhere on the page (a sibling
// Dialog, for instance) keeps its own Tab walk; the app behind the room is
// Inert, so focus only needs pulling back when it fell to <body> or when the
// Walk reached the room's own first/last control. `visibleOnly` keeps a
// CSS-hidden control out of the walk, for the dialogs that used to check it
// Themselves.
export const trapTabKey = function trapTabKey(
  event: KeyboardEvent,
  container: HTMLElement | undefined,
  { visibleOnly = false }: { visibleOnly?: boolean } = {},
): boolean {
  if (event.key !== "Tab") {
    return false;
  }

  const focusable = focusableWithin(container, visibleOnly),
    active = document.activeElement,
    first = focusable[0],
    last = focusable.at(-1);

  if (!last) {
    event.preventDefault();
    container?.focus({ preventScroll: true });
    return true;
  }

  {
    const atRoom = active === container,
      inside =
        atRoom || (active instanceof Node && container?.contains(active));

    if (!inside && active !== document.body) {
      return false;
    }

    {
      const wrapBackward =
          event.shiftKey && (atRoom || !inside || active === first),
        wrapForward = !event.shiftKey && (atRoom || !inside || active === last);

      if (!wrapBackward && !wrapForward) {
        return false;
      }

      event.preventDefault();
      let value;
      if (wrapBackward) {
        value = last;
      } else {
        value = first;
      }
      value.focus({ preventScroll: true });
    }
  }
  return true;
};
