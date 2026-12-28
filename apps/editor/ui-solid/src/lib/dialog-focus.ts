import domTypeGuards from "./dom-guards";

interface FocusSnapshot {
  readonly activeElement: LockedElement | null;
  readonly isAtRoom: boolean;
  readonly isInside: boolean;
}

interface Boundary {
  readonly first: LockedHTMLElement | undefined;
  readonly last: LockedHTMLElement | undefined;
  readonly isAtRoom: boolean;
  readonly isInside: boolean;
}

const TABBABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "summary",
    "[tabindex]:not([tabindex='-1'])",
  ].join(","),
  isReachable = function isReachable(
    element: LockedHTMLElement,
    isVisibleOnly: boolean,
  ): boolean {
    const hiddenAncestor = element.closest(
      "[hidden], [aria-hidden='true'], [inert]",
    );
    return (
      hiddenAncestor === null &&
      (!isVisibleOnly || element.offsetParent !== null)
    );
  },
  listFocusable = function listFocusable(
    container: LockedHTMLElement | undefined,
    isVisibleOnly: boolean,
  ): readonly HTMLElement[] {
    if (!container) {
      return [];
    }

    const matches: HTMLElement[] = [];

    for (const element of container.querySelectorAll<HTMLElement>(
      TABBABLE_SELECTOR,
    )) {
      if (isReachable(element, isVisibleOnly)) {
        matches.push(element);
      }
    }

    return matches;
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
  snapshotFocus = function snapshotFocus(
    container: LockedHTMLElement | undefined,
  ): FocusSnapshot {
    const { activeElement } = document,
      isAtRoom =
        container !== undefined &&
        activeElement === domTypeGuards.requireElement(container),
      isInside =
        isAtRoom ||
        (activeElement instanceof Node &&
          container?.contains(activeElement) === true);

    return { activeElement, isAtRoom, isInside };
  },
  isAtBoundary = function isAtBoundary(
    activeElement: LockedElement | null,
    target: LockedHTMLElement | undefined,
  ): boolean {
    return (
      target !== undefined &&
      activeElement === domTypeGuards.requireElement(target)
    );
  },
  isWrapBoundary = function isWrapBoundary(
    event: LockedDOMKeyboardEvent,
    activeElement: LockedElement | null,
    boundary: Boundary,
  ): boolean {
    if (boundary.isAtRoom || !boundary.isInside) {
      return true;
    }

    if (event.shiftKey) {
      return isAtBoundary(activeElement, boundary.first);
    }
    return isAtBoundary(activeElement, boundary.last);
  },
  boundaryFor = function boundaryFor(
    snapshot: FocusSnapshot,
    focusable: readonly LockedHTMLElement[],
  ): Boundary {
    return {
      first: focusable.at(0),
      isAtRoom: snapshot.isAtRoom,
      isInside: snapshot.isInside,
      last: focusable.at(-1),
    };
  },
  wrappingTarget = function wrappingTarget(
    event: LockedDOMKeyboardEvent,
    container: LockedHTMLElement | undefined,
    focusable: readonly LockedHTMLElement[],
  ): LockedHTMLElement | undefined {
    const snapshot = snapshotFocus(container),
      boundary = boundaryFor(snapshot, focusable);

    if (!snapshot.isInside && snapshot.activeElement !== document.body) {
      return undefined;
    }
    if (!isWrapBoundary(event, snapshot.activeElement, boundary)) {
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
    {
      visibleOnly: isVisibleOnly = false,
    }: { readonly visibleOnly?: boolean } = {},
  ): boolean {
    if (event.key !== "Tab") {
      return false;
    }

    const focusable = listFocusable(container, isVisibleOnly),
      target = wrappingTarget(event, container, focusable);
    if (focusable.length === 0) {
      return doesFocusEmptyContainer(event, container);
    }

    return doesFocusTarget(event, target);
  };

export default doesTrapTabKey;
