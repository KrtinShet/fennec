"use client";

import { FolderKanban, GitBranch } from "lucide-react";
import { useProject } from "@/contexts/project-context";
import { useWorkspace } from "@/contexts/workspace-context";
import type { ExtendedProject } from "@/api/mock/data";
import { cn } from "@/lib/utils";

const STATUS_DOT: Record<string, string> = {
  active: "bg-green-400",
  idle: "bg-zinc-400",
  error: "bg-red-400",
};

function ProjectCard({
  project,
  onSelect,
}: {
  project: ExtendedProject;
  onSelect: () => void;
}) {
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
          <span className="truncate text-xs text-muted-foreground">
            {project.description}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {project.languages.map((lang) => (
          <span
            key={lang}
            className="rounded bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
          >
            {lang}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <GitBranch className="h-3 w-3" />
          {project.repositories.length}{" "}
          {project.repositories.length === 1 ? "repo" : "repos"}
        </span>
        <span>{project.task_count} tasks</span>
        {project.running_tasks > 0 && (
          <span className="text-green-400">
            {project.running_tasks} running
          </span>
        )}
      </div>
    </button>
  );
}

export function ProjectPicker() {
  const { projects, setCurrentProject } = useProject();
  const { currentWorkspace } = useWorkspace();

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
            <p className="text-sm text-muted-foreground">
              No projects in this workspace yet.
            </p>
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
