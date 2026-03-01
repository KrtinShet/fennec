"use client";

import { useEffect, useState } from "react";
import type { ToastStore, Toast } from "@/hooks/use-toast";

const VARIANT_STYLES = {
  success: "bg-teal-900/90 border-teal-500/30 text-teal-200",
  error: "bg-fennec-red-900/90 border-fennec-red-500/30 text-fennec-red-200",
  info: "bg-bg-surface/95 border-border-default text-text-primary",
} as const;

const VARIANT_ICON = {
  success: "\u2713",
  error: "\u2717",
  info: "\u2139",
} as const;

export function Toaster({ store }: { store: ToastStore }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setToasts([...store.toasts]);
    }, 100);
    return () => clearInterval(interval);
  }, [store]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`
            pointer-events-auto
            flex items-center gap-2.5
            rounded-lg border px-4 py-2.5 shadow-xl
            backdrop-blur-sm
            animate-slide-in
            max-w-sm
            ${VARIANT_STYLES[toast.variant]}
          `}
        >
          <span className="shrink-0 text-sm font-bold">{VARIANT_ICON[toast.variant]}</span>
          <span className="text-sm leading-snug">{toast.message}</span>
          <button
            onClick={() => store.dismiss(toast.id)}
            className="shrink-0 ml-2 rounded p-0.5 opacity-60 hover:opacity-100 transition-opacity"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
