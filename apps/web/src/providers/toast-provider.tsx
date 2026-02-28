"use client";

import { useMemo, type ReactNode } from "react";
import { ToastContext, createToastStore } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";

export function ToastProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => createToastStore(), []);

  return (
    <ToastContext.Provider value={store}>
      {children}
      <Toaster store={store} />
    </ToastContext.Provider>
  );
}
