"use client";

import type { ReactNode } from "react";
import { PanelContext, usePanelProvider } from "@/hooks/use-panel";

export function PanelProvider({ children }: { children: ReactNode }) {
  const value = usePanelProvider();

  return (
    <PanelContext.Provider value={value}>
      {children}
    </PanelContext.Provider>
  );
}
