"use client";

import { useState } from "react";
import { ChevronsUpDown, Check, Plus } from "lucide-react";
import { useProject } from "@/contexts/project-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateProjectDialog } from "@/components/project/create-project-dialog";
import { cn } from "@/lib/utils";

const STATUS_COLOR: Record<string, string> = {
  active: "bg-green-400",
  idle: "bg-zinc-400",
  error: "bg-red-400",
};

interface ProjectSelectorProps {
  collapsed?: boolean;
}

export function ProjectSelector({ collapsed }: ProjectSelectorProps) {
  const { projects, currentProject, setCurrentProject, loading } = useProject();
  const [createOpen, setCreateOpen] = useState(false);

  if (loading) {
    return (
      <div className="px-0 py-0.5">
        <div className="h-8 animate-pulse rounded-md bg-sidebar-accent/50" />
      </div>
    );
  }

  if (!currentProject) {
    return null; // ProjectGate handles the picker
  }

  return (
    <div className="px-0 py-0.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start gap-2 truncate h-8",
              collapsed && "justify-center px-0",
            )}
            size="sm"
          >
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                STATUS_COLOR[currentProject.status] ?? "bg-zinc-400",
              )}
            />
            {!collapsed && (
              <>
                <span className="truncate text-[12px] font-medium text-muted-foreground">
                  {currentProject.name}
                </span>
                <ChevronsUpDown className="ml-auto h-3 w-3 shrink-0 opacity-30" />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground/60">
            Projects
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {projects.map((project) => {
            const isActive = currentProject.id === project.id;
            return (
              <DropdownMenuItem
                key={project.id}
                onClick={() => setCurrentProject(project)}
                className={cn(
                  "cursor-pointer gap-2 py-1.5",
                  isActive && "bg-sidebar-accent/60",
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    STATUS_COLOR[project.status] ?? "bg-zinc-400",
                  )}
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[12px] font-medium">
                    {project.name}
                  </span>
                  <span className="truncate text-[10px] text-muted-foreground/50">
                    {(project.languages ?? []).join(", ")}
                  </span>
                </div>
                {isActive && (
                  <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer gap-2"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="text-[12px]">Create Project</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
