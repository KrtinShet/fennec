"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/query-keys";
import {
  useGetWorkspaces,
  useCreateWorkspace as useCreateWorkspaceMutation,
  useDeleteWorkspace as useDeleteWorkspaceMutation,
} from "@/api/workspace";

/* eslint-disable @typescript-eslint/no-explicit-any */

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
  workspaces: any[];
  currentWorkspace: any | null;
  setCurrentWorkspace: (ws: any) => void;
  loading: boolean;
  refreshWorkspaces: () => Promise<void>;
  createWorkspace: (
    name: string,
    description?: string,
    type?: WorkspaceType,
    accent?: string,
  ) => Promise<any>;
  deleteWorkspace: (id: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const STORAGE_KEY = "fennec-workspace-id";

function getAccent(ws: any): string | null {
  return ws?.accent ?? ws?.accentColor ?? null;
}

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
  const queryClient = useQueryClient();
  const { workspaces: fetchedWorkspaces, workspacesLoading } =
    useGetWorkspaces();
  const createMutation = useCreateWorkspaceMutation();
  const deleteMutation = useDeleteWorkspaceMutation();

  const [currentWorkspace, setCurrentWorkspaceState] = useState<any | null>(
    null,
  );

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (workspacesLoading || fetchedWorkspaces.length === 0) return;

    const savedId = localStorage.getItem(STORAGE_KEY);
    const saved = fetchedWorkspaces.find((w: any) => w.id === savedId);
    if (saved) {
      setCurrentWorkspaceState(saved);
      applyAccentColor(getAccent(saved));
    } else {
      setCurrentWorkspaceState(fetchedWorkspaces[0]);
      localStorage.setItem(STORAGE_KEY, fetchedWorkspaces[0].id);
      applyAccentColor(getAccent(fetchedWorkspaces[0]));
    }
  }, [fetchedWorkspaces, workspacesLoading]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const setCurrentWorkspace = useCallback((ws: any) => {
    setCurrentWorkspaceState(ws);
    localStorage.setItem(STORAGE_KEY, ws.id);
    applyAccentColor(getAccent(ws));
  }, []);

  const createWorkspace = useCallback(
    async (
      name: string,
      description?: string,
      type?: WorkspaceType,
      accent?: string,
    ): Promise<any> => {
      const created = await createMutation.mutateAsync({
        name,
        description: description ?? "",
        type,
        accent,
      });
      if (created) {
        setCurrentWorkspace(created);
      }
      return created;
    },
    [createMutation, setCurrentWorkspace],
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      await deleteMutation.mutateAsync(id);
      if (currentWorkspace?.id === id && fetchedWorkspaces.length > 1) {
        const remaining = fetchedWorkspaces.filter((w: any) => w.id !== id);
        if (remaining.length > 0) {
          setCurrentWorkspace(remaining[0]);
        }
      }
    },
    [deleteMutation, currentWorkspace, fetchedWorkspaces, setCurrentWorkspace],
  );

  const refreshWorkspaces = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.workspaces.all(),
    });
  }, [queryClient]);

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces: fetchedWorkspaces,
        currentWorkspace,
        setCurrentWorkspace,
        loading: workspacesLoading,
        refreshWorkspaces,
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
