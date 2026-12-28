// Shared combobox chrome for the Select, Tags field, and the table filter tag
// List.
const ariaControlsFor = function ariaControlsFor(
    isOpen: boolean,
    listboxId: string,
  ): string | undefined {
    if (isOpen) {
      return listboxId;
    }
    return undefined;
  },
  highlightedClassName = function highlightedClassName(
    isHighlighted: boolean,
  ): string {
    if (isHighlighted) {
      return " is-highlighted";
    }
    return "";
  },
  optionReferenceFor = function optionReferenceFor(
    isHighlighted: boolean,
    scrollOptionIntoView: (
      element: LockedHTMLElement | null | undefined,
    ) => void,
  ): ((element: LockedHTMLElement | null | undefined) => void) | undefined {
    if (isHighlighted) {
      return scrollOptionIntoView;
    }
    return undefined;
  },
  listboxChromeModule = {
    ariaControlsFor,
    highlightedClassName,
    optionRefFor: optionReferenceFor,
  };

export default listboxChromeModule;
