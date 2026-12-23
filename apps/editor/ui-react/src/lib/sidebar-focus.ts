import domTypeGuards from "./dom-guards";

const takeReturnFocus = function takeReturnFocus(
    isRestoreFocus: boolean,
    returnFocusReference: { readonly current: LockedHTMLElement | undefined },
  ): LockedHTMLElement | undefined {
    let returnFocus = returnFocusReference.current;
    if (!isRestoreFocus) {
      returnFocus = undefined;
    }
    Reflect.set(returnFocusReference, "current", undefined);
    return returnFocus;
  },
  doesRestoreReturnFocus = function doesRestoreReturnFocus(
    returnFocus: LockedHTMLElement,
  ): boolean {
    if (returnFocus.isConnected) {
      returnFocus.focus({ preventScroll: true });
      if (
        document.activeElement === domTypeGuards.requireElement(returnFocus)
      ) {
        return true;
      }
    }
    return false;
  },
  focusPageFallback = function focusPageFallback(
    pageFocusReference:
      | { readonly current: LockedHTMLElement | null }
      | undefined,
  ): void {
    if (pageFocusReference?.current) {
      pageFocusReference.current.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },
  isPageFocus = function isPageFocus(
    active: LockedElement | null,
    nav: LockedHTMLElement | null,
  ): active is HTMLElement {
    return (
      active instanceof HTMLElement &&
      active !== document.body &&
      nav?.contains(active) !== true
    );
  },
  sidebarFocusModule = {
    doesRestoreReturnFocus,
    focusPageFallback,
    isPageFocus,
    takeReturnFocus,
  };

export default sidebarFocusModule;
