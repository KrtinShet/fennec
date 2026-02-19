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
import { useWorkspace } from "@/contexts/workspace-context";
import { useGetProjects } from "@/api/project";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface ProjectContextValue {
  projects: any[];
  currentProject: any | null;
  setCurrentProject: (project: any) => void;
  loading: boolean;
  refreshProjects: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

function storageKey(workspaceId: string): string {
  return `fennec-project-id-${workspaceId}`;
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { currentWorkspace, loading: workspaceLoading } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";

  const { projects: fetchedProjects, projectsLoading } =
    useGetProjects(workspaceId);

  const [currentProject, setCurrentProjectState] = useState<any | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (workspaceLoading || projectsLoading) return;

    if (!workspaceId || fetchedProjects.length === 0) {
      setCurrentProjectState(null);
      return;
    }

    const savedId = localStorage.getItem(storageKey(workspaceId));
    const saved = fetchedProjects.find((p: any) => p.id === savedId);
    if (saved) {
      setCurrentProjectState(saved);
    } else if (fetchedProjects.length === 1) {
      setCurrentProjectState(fetchedProjects[0]);
      localStorage.setItem(storageKey(workspaceId), fetchedProjects[0].id);
    } else {
      setCurrentProjectState(null);
    }
  }, [fetchedProjects, projectsLoading, workspaceLoading, workspaceId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const setCurrentProject = useCallback(
    (project: any) => {
      setCurrentProjectState(project);
      if (workspaceId) {
        localStorage.setItem(storageKey(workspaceId), project.id);
      }
    },
    [workspaceId],
  );

  const refreshProjects = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() });
  }, [queryClient]);

  return (
    <ProjectContext.Provider
      value={{
        projects: fetchedProjects,
        currentProject,
        setCurrentProject,
        loading: projectsLoading,
        refreshProjects,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProject must be used within ProjectProvider");
  return ctx;
}
