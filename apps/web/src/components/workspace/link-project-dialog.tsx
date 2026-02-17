"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/client";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/components/ui/toast";
import { Project } from "@/types/project";

interface LinkProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  linkedProjectIds: string[];
  onLinked: () => void;
}

export function LinkProjectDialog({
  open,
  onOpenChange,
  linkedProjectIds,
  onLinked,
}: LinkProjectDialogProps) {
  const { currentWorkspace } = useWorkspace();
  const { toast } = useToast();
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient<Project[]>("/api/projects");
      setAllProjects(data);
    } catch {
      setAllProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchProjects();
      setSelectedId(null);
      setSearch("");
    }
  }, [open, fetchProjects]);

  const linkedSet = useMemo(
    () => new Set(linkedProjectIds),
    [linkedProjectIds],
  );

  const available = useMemo(() => {
    const unlinked = allProjects.filter((p) => !linkedSet.has(p.id));
    if (!search.trim()) return unlinked;
    const q = search.trim().toLowerCase();
    return unlinked.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q),
    );
  }, [allProjects, linkedSet, search]);

  async function handleLink() {
    if (!selectedId || !currentWorkspace) return;
    setSubmitting(true);
    try {
      await apiClient(`/api/workspaces/${currentWorkspace.id}/projects`, {
        method: "POST",
        body: JSON.stringify({ project_id: selectedId }),
      });
      toast({ title: "Project linked" });
      onLinked();
      onOpenChange(false);
    } catch {
      toast({ title: "Failed to link project", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Link Project</DialogTitle>
          <DialogDescription>
            Select a project to link to this workspace.
          </DialogDescription>
        </DialogHeader>

        <Input
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />

        <div className="flex-1 overflow-y-auto min-h-0 max-h-[40vh] border rounded-md">
          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded bg-muted animate-pulse" />
              ))}
            </div>
          ) : available.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              {allProjects.length === 0
                ? "No projects found. Register projects with the Fennec CLI first."
                : "No unlinked projects match your search."}
            </div>
          ) : (
            <ul className="divide-y">
              {available.map((project) => (
                <li
                  key={project.id}
                  className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-accent ${
                    selectedId === project.id ? "bg-accent" : ""
                  }`}
                  onClick={() => setSelectedId(project.id)}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {project.name}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono truncate">
                      {project.path}
                    </p>
                  </div>
                  {selectedId === project.id && (
                    <div className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleLink} disabled={!selectedId || submitting}>
            {submitting ? "Linking..." : "Link Project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
