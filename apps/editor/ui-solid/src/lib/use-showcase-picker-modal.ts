/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- The use-showcase-picker-modal module keeps the ported React structure and co-located handlers. */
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
const { isEditableElement: isEditableElementSolid } = editableElementModule,
  handlePickerShortcutSolid = function handlePickerShortcutSolid(
    eventSolid: LockedDOMKeyboardEvent,
    filterBarReferenceSolid: LockedReferenceObject<{
      readonly focus: () => void;
    } | null>,
  ): void {
    const isTypingSolid = isEditableElementSolid(eventSolid.target);
    if (
      eventSolid.key !== "/" ||
      eventSolid.metaKey ||
      eventSolid.ctrlKey ||
      eventSolid.altKey ||
      isTypingSolid
    ) {
      return;
    }
    eventSolid.preventDefault();
    filterBarReferenceSolid.current?.focus();
  },
  createPickerShortcutHandlerSolid = function createPickerShortcutHandlerSolid(
    readFilterBarSolid: () => LockedReferenceObject<{
      readonly focus: () => void;
    } | null>,
  ): (eventSolid: LockedDOMKeyboardEvent) => void {
    return function filterShortcutSolid(
      eventSolid: LockedDOMKeyboardEvent,
    ): void {
      handlePickerShortcutSolid(eventSolid, readFilterBarSolid());
    };
  },
  // The picker's window-level keys: `/` reaches the one filter input from
  // Anywhere in the popup; standalone, Escape dismisses the modal and Tab stays
  // Inside it. Embedded, the Add dialog owns both.
  useShowcasePickerModalSolid = function useShowcasePickerModalSolid(
    optionsSolid: UseShowcasePickerModalOptions,
  ): void {
    const panelBoxSolid = {
        get value(): LockedHTMLElement | undefined {
          return optionsSolid.panelRef.current ?? undefined;
        },
      },
      focusTrapSolid = useFocusTrap(panelBoxSolid, {
        enabled: (): boolean => !optionsSolid.embedded,
        onDismiss: (): void => {
          optionsSolid.onClose();
        },
        visibleOnly: true,
      });
    useWindowShortcuts([
      createPickerShortcutHandlerSolid(
        (): LockedReferenceObject<{
          readonly focus: () => void;
        } | null> => optionsSolid.filterBarRef,
      ),
      focusTrapSolid,
    ]);
  };

export default useShowcasePickerModalSolid;
