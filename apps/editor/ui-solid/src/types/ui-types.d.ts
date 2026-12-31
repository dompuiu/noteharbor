// Shared overlay contracts. They live here so lib hooks can accept toast and
// Confirmation handles without importing components.

declare namespace UiTypes {
  type PreferencesReady = Readonly<Promise<void>>;
  type ToastTone = "success" | "danger" | "info";
  type ToastContent = ReadonlyContent;

  interface ToastAction {
    readonly label: string;
    readonly onClick: () => void;
  }

  interface ToastHandle {
    readonly show: (
      message: ToastContent,
      tone?: ToastTone,
      action?: Readonly<ToastAction>,
    ) => void;
  }

  interface ConfirmationOptions {
    readonly body?: string;
    readonly cancelLabel?: string;
    readonly children?: ToastContent | (() => ReadonlyContent);
    readonly confirmLabel?: string;
    readonly title: string;
  }
}
