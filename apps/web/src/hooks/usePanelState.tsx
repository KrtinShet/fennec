import { createContext, useContext, useState, useMemo, type ReactNode } from "react";
import type { PanelState } from "../lib/types.js";

const CLOSED: PanelState = { type: "none" };

interface PanelContextValue {
  panel: PanelState;
  openPanel: (state: PanelState) => void;
  closePanel: () => void;
}

export const PanelContext = createContext<PanelContextValue>({
  panel: CLOSED,
  openPanel: () => {},
  closePanel: () => {},
});

export function usePanelState() {
  return useContext(PanelContext);
}

export function PanelProvider({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<PanelState>(CLOSED);
  const value = useMemo(() => ({
    panel,
    openPanel: (state: PanelState) => setPanel(state),
    closePanel: () => setPanel(CLOSED),
  }), [panel]);
  return <PanelContext value={value}>{children}</PanelContext>;
}
