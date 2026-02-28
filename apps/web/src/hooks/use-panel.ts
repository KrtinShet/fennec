"use client";

import { createContext, useCallback, useContext, useState } from "react";

export type PanelType =
  | "none"
  | "artifact"
  | "task-detail"
  | "agent-theater"
  | "idea-wizard"
  | "create-task"
  | "task-timeline";

export interface PanelState {
  type: PanelType;
  props: Record<string, unknown>;
}

export interface PanelActions {
  openPanel: (type: Exclude<PanelType, "none">, props?: Record<string, unknown>) => void;
  closePanel: () => void;
}

export type PanelContextValue = PanelState & PanelActions;

const defaultState: PanelState = { type: "none", props: {} };

export const PanelContext = createContext<PanelContextValue>({
  ...defaultState,
  openPanel: () => {},
  closePanel: () => {},
});

export function usePanelState(): PanelContextValue {
  return useContext(PanelContext);
}

export function usePanelProvider(): PanelContextValue {
  const [state, setState] = useState<PanelState>(defaultState);

  const openPanel = useCallback(
    (type: Exclude<PanelType, "none">, props: Record<string, unknown> = {}) => {
      setState({ type, props });
    },
    [],
  );

  const closePanel = useCallback(() => {
    setState(defaultState);
  }, []);

  return { ...state, openPanel, closePanel };
}
