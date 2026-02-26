import { createContext, useContext } from "react";
import type { Project } from "../lib/types.js";

export interface ProjectContextValue {
  project: Project | null;
  projectId: string | null;
  setProject: (project: Project | null) => void;
}

export const ProjectContext = createContext<ProjectContextValue>({
  project: null,
  projectId: null,
  setProject: () => {},
});

export function useProject(): ProjectContextValue {
  return useContext(ProjectContext);
}
