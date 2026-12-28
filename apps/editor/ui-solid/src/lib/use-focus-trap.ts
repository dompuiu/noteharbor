/* oxlint-disable typescript/prefer-readonly-parameter-types -- Mutable element boxes and DOM events pass through these helpers by design. */
import type { WindowKeyHandler } from "./use-window-shortcuts";
import trapTabKey from "./dialog-focus";

type OptionalBooleanOption = boolean | (() => boolean);

interface ElementBox {
  value?: LockedHTMLElement;
}

interface UseFocusTrapOptions {
  readonly dismissible?: OptionalBooleanOption;
  readonly enabled?: OptionalBooleanOption;
  readonly onDismiss?: () => void;
  readonly visibleOnly?: OptionalBooleanOption;
}

// The dialog keyboard contract as one handler for useWindowShortcuts, so the
// Dialog still owns a single listener. Enter and Space belong to the focused
// Control; Escape runs the caller's dismiss rule; Tab stays inside the panel
// Through the shared trap.
const isOptionEnabled = function isOptionEnabled(
    value: OptionalBooleanOption | undefined,
    isFallbackEnabled: boolean,
  ): boolean {
    if (value === undefined) {
      return isFallbackEnabled;
    }
    if (typeof value === "function") {
      return value();
    }
    return value;
  },
  dismissFocusTrap = function dismissFocusTrap(
    event: LockedDOMKeyboardEvent,
    options: UseFocusTrapOptions,
  ): void {
    if (!isOptionEnabled(options.dismissible, true)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    options.onDismiss?.();
  },
  handleFocusTrapKey = function handleFocusTrapKey(
    event: LockedDOMKeyboardEvent,
    container: ElementBox,
    options: UseFocusTrapOptions,
  ): void {
    if (!isOptionEnabled(options.enabled, true)) {
      return;
    }
    if (event.key === "Escape") {
      dismissFocusTrap(event, options);
      return;
    }
    trapTabKey(event, container.value, {
      visibleOnly: isOptionEnabled(options.visibleOnly, false),
    });
  },
  useFocusTrap = function useFocusTrap(
    container: ElementBox,
    options: UseFocusTrapOptions = {},
  ): WindowKeyHandler {
    return (event) => {
      handleFocusTrapKey(event, container, options);
    };
  };

export default useFocusTrap;
