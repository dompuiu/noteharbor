import editableElementModule from "../lib/editable-element";

const { isEditableElement } = editableElementModule,
  isOverlayKeyEventTarget = function isOverlayKeyEventTarget(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.target instanceof Element &&
      Boolean(
        event.target.closest(
          "[role='dialog'], [role='menu'], [role='listbox'], " +
            ".select-dropdown, .scrape-conflict-overlay",
        ),
      )
    );
  },
  doesBlurEditableKeyTarget = function doesBlurEditableKeyTarget(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (
      !(event.target instanceof HTMLElement) ||
      !isEditableElement(event.target)
    ) {
      return false;
    }

    event.target.blur();
    return true;
  },
  allNotesScreenKeyboardModule = {
    doesBlurEditableKeyTarget,
    isOverlayKeyEventTarget,
  };

export default allNotesScreenKeyboardModule;
