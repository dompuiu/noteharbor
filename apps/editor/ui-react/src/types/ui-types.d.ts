// Shared overlay contracts. They live here so lib hooks can accept toast and
// Confirmation handles without importing components.

declare namespace UiTypes {
  type PreferencesReady = Readonly<Promise<void>>;
  type ToastTone = "success" | "danger" | "info";

  interface ToastAction {
    readonly label: string;
    readonly onClick: () => void;
  }

  interface ToastHandle {
    readonly show: (
      message: LockedReactNode,
      tone?: ToastTone,
      action?: ToastAction,
    ) => void;
  }

  interface ConfirmationOptions {
    readonly body?: string;
    readonly cancelLabel?: string;
    readonly children?: LockedReactNode;
    readonly confirmLabel?: string;
    readonly title: string;
  }
}
