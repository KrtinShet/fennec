"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { getProjectsForWorkspace, type ExtendedProject } from "@/api/mock/data";

interface ProjectContextValue {
  projects: ExtendedProject[];
  currentProject: ExtendedProject | null;
  setCurrentProject: (project: ExtendedProject) => void;
  loading: boolean;
  refreshProjects: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

function storageKey(workspaceId: string): string {
  return `fennec-project-id-${workspaceId}`;
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const { currentWorkspace, loading: workspaceLoading } = useWorkspace();
  const [projects, setProjects] = useState<ExtendedProject[]>([]);
  const [currentProject, setCurrentProjectState] =
    useState<ExtendedProject | null>(null);
  const [loading, setLoading] = useState(true);

  const workspaceId = currentWorkspace?.id ?? "";

  const fetchProjects = useCallback(async () => {
    if (!workspaceId) {
      setProjects([]);
      setCurrentProjectState(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const data = getProjectsForWorkspace(workspaceId);
    setProjects(data);

    const savedId = localStorage.getItem(storageKey(workspaceId));
    const saved = data.find((p) => p.id === savedId);
    if (saved) {
      setCurrentProjectState(saved);
    } else if (data.length === 1) {
      // Auto-select when there's only one project — skip the picker
      setCurrentProjectState(data[0]);
      localStorage.setItem(storageKey(workspaceId), data[0].id);
    } else {
      setCurrentProjectState(null);
    }
    setLoading(false);
  }, [workspaceId]);

  /* eslint-disable react-hooks/set-state-in-effect -- loading projects on workspace change */
  useEffect(() => {
    if (!workspaceLoading) {
      fetchProjects();
    }
  }, [fetchProjects, workspaceLoading]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const setCurrentProject = useCallback(
    (project: ExtendedProject) => {
      setCurrentProjectState(project);
      if (workspaceId) {
        localStorage.setItem(storageKey(workspaceId), project.id);
      }
    },
    [workspaceId],
  );

  return (
    <ProjectContext.Provider
      value={{
        projects,
        currentProject,
        setCurrentProject,
        loading,
        refreshProjects: fetchProjects,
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
