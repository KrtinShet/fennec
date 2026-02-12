"use client";

import { useProject } from "@/contexts/project-context";
import { ProjectPicker } from "@/components/project-picker";

export function ProjectGate({ children }: { children: React.ReactNode }) {
  const { currentProject, loading } = useProject();

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground/20 border-t-primary" />
          <p className="text-sm text-muted-foreground">Loading projects...</p>
        </div>
      </div>
    );
  }

  if (!currentProject) {
    return <ProjectPicker />;
  }

  return <>{children}</>;
}
