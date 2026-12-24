import type { WindowKeyHandler } from "./use-window-shortcuts";
import trapTabKey from "./dialog-focus";

interface UseFocusTrapOptions {
  readonly enabled?: boolean;
  // False holds Escape back while the dialog finishes a write.
  readonly dismissible?: boolean;
  // Skip CSS-hidden controls, for the dialogs that used to filter them out.
  readonly visibleOnly?: boolean;
  readonly onDismiss?: () => void;
}

// The dialog keyboard contract as one handler for useWindowShortcuts, so the
// Dialog still owns a single listener. Enter and Space belong to the focused
// Control; Escape runs the caller's dismiss rule; Tab stays inside the panel
// Through the shared trap. A dialog that handles other keys as well lists
// This handler beside its own in the same registry call.
const dismissFocusTrap = function dismissFocusTrap(
    event: LockedDOMKeyboardEvent,
    options: UseFocusTrapOptions,
  ): void {
    if (options.dismissible === false) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    options.onDismiss?.();
  },
  handleFocusTrapKey = function handleFocusTrapKey(
    event: LockedDOMKeyboardEvent,
    containerReference: LockedReferenceObject<LockedHTMLElement | null>,
    options: UseFocusTrapOptions,
  ): void {
    if (options.enabled === false) {
      return;
    }
    if (event.key === "Escape") {
      dismissFocusTrap(event, options);
      return;
    }
    trapTabKey(event, containerReference.current ?? undefined, {
      visibleOnly: options.visibleOnly === true,
    });
  },
  useFocusTrap = function useFocusTrap(
    containerReference: LockedReferenceObject<LockedHTMLElement | null>,
    {
      enabled = true,
      dismissible = true,
      visibleOnly = false,
      onDismiss,
    }: UseFocusTrapOptions = {},
  ): WindowKeyHandler {
    return (event) => {
      handleFocusTrapKey(event, containerReference, {
        dismissible,
        enabled,
        onDismiss,
        visibleOnly,
      });
    };
  };

export default useFocusTrap;
