// Input types that hold no text of their own. A printable shortcut may pass
// Through them (the space bar still activates them natively).
const NON_TEXT_INPUT_TYPES = new Set([
    "button",
    "checkbox",
    "color",
    "file",
    "image",
    "radio",
    "range",
    "reset",
    "submit",
  ]),
  MODAL_SURFACE_SELECTOR =
    "[role='dialog'], [role='alertdialog'], .edit-note-overlay, .slideshow-screen--overlay",
  TABLE_RAIL_SELECTOR = ".table-rail",
  isEditableElement = function isEditableElement(element: unknown): boolean {
    return (
      element instanceof HTMLElement &&
      (element.tagName === "INPUT" ||
        element.tagName === "TEXTAREA" ||
        element.tagName === "SELECT" ||
        // eslint-disable-next-line typescript/no-unnecessary-boolean-literal-compare -- Jsdom leaves isContentEditable undefined on non-editable elements.
        element.isContentEditable === true)
    );
  },
  hasOwnTextEntry = function hasOwnTextEntry(
    element: LockedHTMLElement,
  ): boolean {
    if (
      element.closest(MODAL_SURFACE_SELECTOR) ||
      element.tagName === "TEXTAREA" ||
      element.tagName === "SELECT"
    ) {
      return true;
    }

    if (element instanceof HTMLInputElement) {
      return !NON_TEXT_INPUT_TYPES.has(element.type);
    }

    // eslint-disable-next-line typescript/no-unnecessary-boolean-literal-compare -- Jsdom leaves isContentEditable undefined on non-editable elements.
    return element.isContentEditable === true;
  },
  doesOwnPrintableShortcut = function doesOwnPrintableShortcut(
    element: LockedElement | undefined,
  ): boolean {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    return hasOwnTextEntry(element);
  },
  editableElementModule = {
    MODAL_SURFACE_SELECTOR,
    TABLE_RAIL_SELECTOR,
    hasOwnTextEntry,
    isEditableElement,
    ownsPrintableShortcut: doesOwnPrintableShortcut,
  };

export default editableElementModule;
