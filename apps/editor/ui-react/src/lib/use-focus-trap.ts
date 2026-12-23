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
const useFocusTrap = function useFocusTrap(
  containerReference: LockedReferenceObject<LockedHTMLElement | null>,
  {
    enabled = true,
    dismissible = true,
    visibleOnly = false,
    onDismiss,
  }: UseFocusTrapOptions = {},
): WindowKeyHandler {
  return (event) => {
    if (!enabled) {
      return;
    }

    if (event.key === "Escape") {
      if (!dismissible) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      onDismiss?.();
      return;
    }

    trapTabKey(event, containerReference.current ?? undefined, { visibleOnly });
  };
};

export default useFocusTrap;
