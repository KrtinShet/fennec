"use client";

import { useState } from "react";
import { FolderKanban, Plus } from "lucide-react";
import { useProject } from "@/contexts/project-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { CreateProjectDialog } from "@/components/project/create-project-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_DOT: Record<string, string> = {
  active: "bg-green-400",
  idle: "bg-zinc-400",
  error: "bg-red-400",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function ProjectCard({
  project,
  onSelect,
}: {
  project: any;
  onSelect: () => void;
}) {
  const languages: string[] = project.languages ?? [];
  return (
    <button
      onClick={onSelect}
      className="group flex flex-col gap-3 rounded-xl border border-border/60 bg-card/50 p-5 text-left transition-all hover:border-primary/40 hover:bg-card"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
          <FolderKanban className="h-4.5 w-4.5 text-primary" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">
              {project.name}
            </span>
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                STATUS_DOT[project.status] ?? "bg-zinc-400",
              )}
            />
          </div>
          {project.description && (
            <span className="truncate text-xs text-muted-foreground">
              {project.description}
            </span>
          )}
        </div>
      </div>

      {languages.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {languages.map((lang: string) => (
            <span
              key={lang}
              className="rounded bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
            >
              {lang}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

export function ProjectPicker() {
  const { projects, setCurrentProject } = useProject();
  const { currentWorkspace } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="flex w-full max-w-2xl flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-1.5">
          <h2 className="text-lg font-semibold">Select a project</h2>
          {currentWorkspace && (
            <p className="text-sm text-muted-foreground">
              {currentWorkspace.name} has {projects.length}{" "}
              {projects.length === 1 ? "project" : "projects"}
            </p>
          )}
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 px-12 py-10 text-center">
            <FolderKanban className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
            <p className="mb-4 text-sm text-muted-foreground">
              No projects in this workspace yet.
            </p>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Create Project
            </Button>
            <CreateProjectDialog
              open={createOpen}
              onOpenChange={setCreateOpen}
            />
          </div>
        ) : (
          <div className="grid w-full gap-3 sm:grid-cols-2">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onSelect={() => setCurrentProject(project)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
