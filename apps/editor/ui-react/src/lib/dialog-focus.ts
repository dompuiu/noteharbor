import domTypeGuards from "./dom-guards";

interface ActiveInfo {
  readonly active: LockedElement | null;
  readonly isAtRoom: boolean;
  readonly isInside: boolean;
}

interface WrapBoundary {
  readonly first: LockedHTMLElement | undefined;
  readonly isAtRoom: boolean;
  readonly isInside: boolean;
  readonly last: LockedHTMLElement | undefined;
}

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
  isFocusableElement = function isFocusableElement(
    element: LockedHTMLElement,
    isVisibleOnly: boolean,
  ): boolean {
    return (
      element.closest("[hidden], [aria-hidden='true'], [inert]") === null &&
      (!isVisibleOnly || element.offsetParent !== null)
    );
  },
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
      if (isFocusableElement(element, isVisibleOnly)) {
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
  getActiveInfo = function getActiveInfo(
    container: LockedHTMLElement | undefined,
  ): ActiveInfo {
    const active = document.activeElement,
      isAtRoom =
        container !== undefined &&
        active === domTypeGuards.requireElement(container);

    return {
      active,
      isAtRoom,
      isInside:
        isAtRoom ||
        (active instanceof Node && container?.contains(active) === true),
    };
  },
  isAtBoundary = function isAtBoundary(
    active: LockedElement | null,
    target: LockedHTMLElement | undefined,
  ): boolean {
    return (
      target !== undefined && active === domTypeGuards.requireElement(target)
    );
  },
  isWrapBoundary = function isWrapBoundary(
    event: LockedDOMKeyboardEvent,
    active: LockedElement | null,
    boundary: WrapBoundary,
  ): boolean {
    if (boundary.isAtRoom || !boundary.isInside) {
      return true;
    }

    if (event.shiftKey) {
      return isAtBoundary(active, boundary.first);
    }
    return isAtBoundary(active, boundary.last);
  },
  getWrapBoundary = function getWrapBoundary(
    info: ActiveInfo,
    focusable: readonly LockedHTMLElement[],
  ): WrapBoundary {
    return {
      first: focusable.at(0),
      isAtRoom: info.isAtRoom,
      isInside: info.isInside,
      last: focusable.at(-1),
    };
  },
  wrapTarget = function wrapTarget(
    event: LockedDOMKeyboardEvent,
    container: LockedHTMLElement | undefined,
    focusable: readonly LockedHTMLElement[],
  ): LockedHTMLElement | undefined {
    const info = getActiveInfo(container),
      boundary = getWrapBoundary(info, focusable);

    if (!info.isInside && info.active !== document.body) {
      return undefined;
    }
    if (!isWrapBoundary(event, info.active, boundary)) {
      return undefined;
    }
    if (event.shiftKey) {
      return boundary.last;
    }
    return boundary.first;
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
