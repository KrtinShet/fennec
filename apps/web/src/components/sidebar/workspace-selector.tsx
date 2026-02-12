"use client";

import { useState } from "react";
import { ChevronsUpDown, Check, Plus, Pencil, Trash2 } from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateWorkspaceDialog } from "@/components/workspace/create-workspace-dialog";
import { RenameWorkspaceDialog } from "@/components/workspace/rename-workspace-dialog";
import { DeleteWorkspaceDialog } from "@/components/workspace/delete-workspace-dialog";
import type { ExtendedWorkspace } from "@/api/mock/data";
import type { Workspace } from "@/contexts/workspace-context";
import { cn } from "@/lib/utils";

interface WorkspaceSelectorProps {
  collapsed?: boolean;
}

export function WorkspaceSelector({ collapsed }: WorkspaceSelectorProps) {
  const { workspaces, currentWorkspace, setCurrentWorkspace, loading } =
    useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [targetWorkspace, setTargetWorkspace] = useState<Workspace | null>(
    null,
  );

  if (loading) {
    return (
      <div className="px-0 py-1">
        <div className="h-9 animate-pulse rounded-md bg-sidebar-accent/50" />
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="px-0 py-1">
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-xs text-muted-foreground"
          size="sm"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="h-4 w-4" />
          {!collapsed && "Create Workspace"}
        </Button>
        <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      </div>
    );
  }

  const currentAccent = (currentWorkspace as ExtendedWorkspace | null)?.accent;

  return (
    <div className="px-0 py-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start gap-2 truncate",
              collapsed && "justify-center px-0",
            )}
            size="sm"
          >
            {/* Accent color dot */}
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/10"
              style={{ backgroundColor: currentAccent ?? "#6B7280" }}
            />
            {!collapsed && (
              <>
                <span className="truncate text-[13px] font-medium">
                  {currentWorkspace?.name ?? "Select"}
                </span>
                <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 opacity-40" />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground/60">
            Workspaces
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {workspaces.map((ws) => {
            const extended = ws as ExtendedWorkspace;
            const isActive = currentWorkspace?.id === ws.id;
            return (
              <DropdownMenuItem
                key={ws.id}
                onClick={() => setCurrentWorkspace(ws)}
                className={cn(
                  "cursor-pointer gap-2.5 py-2",
                  isActive && "bg-sidebar-accent/60",
                )}
              >
                {/* Accent dot */}
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/10"
                  style={{ backgroundColor: extended.accent }}
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-medium">
                    {ws.name}
                  </span>
                  {ws.description && (
                    <span className="truncate text-[11px] text-muted-foreground/60">
                      {ws.description}
                    </span>
                  )}
                </div>
                {isActive && (
                  <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          {currentWorkspace && (
            <>
              <DropdownMenuItem
                className="cursor-pointer gap-2"
                onClick={() => {
                  setTargetWorkspace(currentWorkspace);
                  setRenameOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="text-[13px]">Rename</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                onClick={() => {
                  setTargetWorkspace(currentWorkspace);
                  setDeleteOpen(true);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="text-[13px]">Delete</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            className="cursor-pointer gap-2"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="text-[13px]">Create Workspace</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      <RenameWorkspaceDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        workspace={targetWorkspace}
      />
      <DeleteWorkspaceDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        workspace={targetWorkspace}
      />
    </div>
  );
}
