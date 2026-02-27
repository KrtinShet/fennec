"use client";

import { createContext, useContext } from "react";

export type ToastVariant = "success" | "error" | "info";

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
  duration: number;
}

export interface ToastStore {
  toasts: Toast[];
  add: (message: string, variant?: ToastVariant, duration?: number) => void;
  dismiss: (id: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

let nextId = 0;

export function createToastStore(): ToastStore {
  let toasts: Toast[] = [];
  const listeners = new Set<() => void>();

  function notify() {
    for (const l of listeners) l();
  }

  function add(message: string, variant: ToastVariant = "info", duration = 3000) {
    const id = String(++nextId);
    toasts = [...toasts, { id, message, variant, duration }];
    notify();

    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
  }

  function dismiss(id: string) {
    toasts = toasts.filter((t) => t.id !== id);
    notify();
  }

  return {
    get toasts() {
      return toasts;
    },
    add,
    dismiss,
    success: (message: string) => add(message, "success", 3000),
    error: (message: string) => add(message, "error", 5000),
  };
}

export const ToastContext = createContext<ToastStore | null>(null);

export function useToast(): ToastStore {
  const store = useContext(ToastContext);
  if (!store) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return store;
}
