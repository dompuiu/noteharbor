"use no memo";

import editableElementModule from "./editable-element";
import useFocusTrap from "./use-focus-trap";
import useWindowShortcuts from "./use-window-shortcuts";

interface UseShowcasePickerModalOptions {
  readonly embedded: boolean;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
  } | null>;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

// The picker filter bar owns the only filter input, so `/` focuses it from
// Anywhere in the popup except a field the user is already typing in.
const { isEditableElement } = editableElementModule,
  handlePickerShortcut = function handlePickerShortcut(
    event: LockedDOMKeyboardEvent,
    filterBarReference: LockedReferenceObject<{
      readonly focus: () => void;
    } | null>,
  ): void {
    const isTyping = isEditableElement(event.target);
    if (
      event.key !== "/" ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      isTyping
    ) {
      return;
    }
    event.preventDefault();
    filterBarReference.current?.focus();
  },
  createPickerShortcutHandler = function createPickerShortcutHandler(
    filterBarReference: LockedReferenceObject<{
      readonly focus: () => void;
    } | null>,
  ): (event: LockedDOMKeyboardEvent) => void {
    return function filterShortcut(event: LockedDOMKeyboardEvent): void {
      handlePickerShortcut(event, filterBarReference);
    };
  },
  // The picker's window-level keys: `/` reaches the one filter input from
  // Anywhere in the popup; standalone, Escape dismisses the modal and Tab stays
  // Inside it. Embedded, the Add dialog owns both.
  useShowcasePickerModal = function useShowcasePickerModal({
    embedded,
    filterBarRef,
    onClose,
    panelRef,
  }: UseShowcasePickerModalOptions): void {
    const focusTrap = useFocusTrap(panelRef, {
      enabled: !embedded,
      onDismiss: onClose,
      visibleOnly: true,
    });
    useWindowShortcuts([createPickerShortcutHandler(filterBarRef), focusTrap]);
  };

export default useShowcasePickerModal;
