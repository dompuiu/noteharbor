/* oxlint-disable typescript/prefer-readonly-parameter-types -- Focus helpers mutate one caller-owned return-focus reference and inspect live focus. */
import domTypeGuards from "./dom-guards";

interface FocusTarget {
  readonly focus: () => void;
}

const takeReturnFocus = function takeReturnFocus(
    isRestoreFocus: boolean,
    returnFocusReference: LockedReferenceObject<LockedHTMLElement | undefined>,
  ): LockedHTMLElement | undefined {
    let returnFocus = returnFocusReference.current;
    if (!isRestoreFocus) {
      returnFocus = undefined;
    }
    returnFocusReference.current = undefined;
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
    pageFocus: FocusTarget | undefined,
  ): void {
    if (pageFocus) {
      pageFocus.focus();
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },
  isPageFocus = function isPageFocus(
    active: LockedElement | null,
    nav: LockedHTMLElement | undefined,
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
