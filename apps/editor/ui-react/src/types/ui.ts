import type { ReactNode } from "react";

// Shared overlay contracts. They live here so lib hooks can accept toast and
// confirmation handles without importing components.

export type ToastTone = "success" | "danger" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastHandle {
  show(message: ReactNode, tone?: ToastTone, action?: ToastAction | null): void;
}

export interface ConfirmationOptions {
  body?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}
