import type { RefObject } from "react";
import { trapTabKey } from "./dialogFocus";
import type { WindowKeyHandler } from "./useWindowShortcuts";

interface UseFocusTrapOptions {
  enabled?: boolean;
  // False holds Escape back while the dialog finishes a write.
  dismissible?: boolean;
  // Skip CSS-hidden controls, for the dialogs that used to filter them out.
  visibleOnly?: boolean;
  onDismiss?: () => void;
}

// The dialog keyboard contract as one handler for useWindowShortcuts, so the
// dialog still owns a single listener. Enter and Space belong to the focused
// control; Escape runs the caller's dismiss rule; Tab stays inside the panel
// through the shared trap. A dialog that handles other keys as well lists
// this handler beside its own in the same registry call.
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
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

    trapTabKey(event, containerRef.current, { visibleOnly });
  };
}
