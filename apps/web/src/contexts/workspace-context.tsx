"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { MOCK_WORKSPACES, type ExtendedWorkspace } from "@/api/mock/data";

export interface Workspace {
  id: string;
  name: string;
  path?: string;
  description?: string;
}

export type WorkspaceType = "service_client" | "product" | "solo";

export const ACCENT_COLORS = [
  { label: "Orange", value: "#FF6B2B" },
  { label: "Purple", value: "#8B5CF6" },
  { label: "Cyan", value: "#06B6D4" },
  { label: "Rose", value: "#F43F5E" },
] as const;

export const WORKSPACE_TYPES: { label: string; value: WorkspaceType }[] = [
  { label: "Product", value: "product" },
  { label: "Service / Client", value: "service_client" },
  { label: "Personal", value: "solo" },
];

interface WorkspaceContextValue {
  workspaces: ExtendedWorkspace[];
  currentWorkspace: ExtendedWorkspace | null;
  setCurrentWorkspace: (ws: ExtendedWorkspace) => void;
  loading: boolean;
  refreshWorkspaces: () => Promise<void>;
  createWorkspace: (
    name: string,
    description?: string,
    type?: WorkspaceType,
    accent?: string,
  ) => Promise<ExtendedWorkspace>;
  deleteWorkspace: (id: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const STORAGE_KEY = "fennec-workspace-id";

function applyAccentColor(accent: string | null) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (accent) {
    root.style.setProperty("--workspace-accent", accent);
  } else {
    root.style.removeProperty("--workspace-accent");
  }
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<ExtendedWorkspace[]>([]);
  const [currentWorkspace, setCurrentWorkspaceState] =
    useState<ExtendedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchWorkspaces = useCallback(async () => {
    try {
      setLoading(true);
      // Use mock data directly
      const data = [...MOCK_WORKSPACES];
      setWorkspaces(data);

      const savedId = localStorage.getItem(STORAGE_KEY);
      const saved = data.find((w) => w.id === savedId);
      if (saved) {
        setCurrentWorkspaceState(saved);
        applyAccentColor(saved.accent);
      } else if (data.length > 0) {
        setCurrentWorkspaceState(data[0]);
        localStorage.setItem(STORAGE_KEY, data[0].id);
        applyAccentColor(data[0].accent);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  const setCurrentWorkspace = useCallback((ws: ExtendedWorkspace) => {
    setCurrentWorkspaceState(ws);
    localStorage.setItem(STORAGE_KEY, ws.id);
    applyAccentColor(ws.accent);
  }, []);

  const createWorkspace = useCallback(
    async (
      name: string,
      description?: string,
      type?: WorkspaceType,
      accent?: string,
    ): Promise<ExtendedWorkspace> => {
      const ws: ExtendedWorkspace = {
        id: `ws_${Date.now().toString(36)}`,
        name,
        description,
        type: type ?? "product",
        accent: accent ?? ACCENT_COLORS[0].value,
      };
      setWorkspaces((prev) => [...prev, ws]);
      setCurrentWorkspace(ws);
      return ws;
    },
    [setCurrentWorkspace],
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      setWorkspaces((prev) => {
        const remaining = prev.filter((w) => w.id !== id);
        if (currentWorkspace?.id === id && remaining.length > 0) {
          setCurrentWorkspace(remaining[0]);
        }
        return remaining;
      });
    },
    [setCurrentWorkspace, currentWorkspace],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        currentWorkspace,
        setCurrentWorkspace,
        loading,
        refreshWorkspaces: fetchWorkspaces,
        createWorkspace,
        deleteWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx)
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
