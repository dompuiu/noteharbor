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
  // Full-screen or modal surfaces that own their keys until dismissed. The Note
  // Editor is an overlay without a dialog role; the slideshow is both, but its
  // Class is kept because some callers build it without the role.
  MODAL_SURFACE_SELECTOR =
    "[role='dialog'], [role='alertdialog'], .edit-note-overlay, .slideshow-screen--overlay",
  // The table's filter rail holds view controls rather than row content, so the
  // Table's Escape and arrow keys keep working while focus is on it.
  TABLE_RAIL_SELECTOR = ".table-rail",
  // Whether an element is a text-bearing form control: the fields whose own
  // Keyboard handling (caret movement, closing a dropdown) should win over the
  // Screen's shortcuts.
  isEditableElement = function isEditableElement(element: unknown): boolean {
    return (
      element instanceof HTMLElement &&
      (element.tagName === "INPUT" ||
        element.tagName === "TEXTAREA" ||
        element.tagName === "SELECT" ||
        element.isContentEditable)
    );
  },
  // Whether the focused element should keep a printable shortcut such as "b"
  // For itself: text entry needs the letter for typing, and a modal surface
  // Owns every key until it closes.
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

    return element.isContentEditable;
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
