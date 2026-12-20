import type { ReactNode } from "react";

// Shared overlay contracts. They live here so lib hooks can accept toast and
// Confirmation handles without importing components.

type ToastTone = "success" | "danger" | "info";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastHandle {
  show(message: ReactNode, tone?: ToastTone, action?: ToastAction): void;
}

interface ConfirmationOptions {
  body?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}

export type { ConfirmationOptions, ToastAction, ToastHandle, ToastTone };
