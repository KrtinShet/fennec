"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import type { AgentHandle, Project, Task } from "@/lib/types";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { useProjects, useTasks, useAgents } from "@/hooks/use-queries";
import { Button, Card, EmptyState, SectionHeader } from "@/components/ui";

export default function ProjectsPage() {
  const { data: projects } = useProjects();
  const { data: tasks } = useTasks();
  const { data: agents } = useAgents();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const handleCreated = useCallback(() => {
    setShowForm(false);
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
  }, [queryClient]);

  const projectList = projects ?? [];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-default px-5 py-3">
        <SectionHeader title="Projects" count={projectList.length} />
        <Button size="sm" onClick={() => setShowForm(true)}>
          + New Project
        </Button>
      </div>

      {/* Create form */}
      {showForm && (
        <CreateProjectForm
          onCreated={handleCreated}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* List */}
      {projectList.length === 0 && !showForm ? (
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            title="No projects registered"
            description="Create a project to start tracking tasks and diagrams"
            action={
              <Button size="sm" onClick={() => setShowForm(true)}>
                Create your first project
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-5">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {projectList.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                tasks={(tasks ?? []).filter((t) => t.projectId === project.id)}
                agents={agents ?? []}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Create Form ───────────────────────────────────────── */

function CreateProjectForm({
  onCreated,
  onCancel,
}: {
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [path, setPath] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim() || !path.trim()) return;
      setSaving(true);
      setError(null);
      try {
        const project = await api.projects.create({ name: name.trim(), path: path.trim() });
        // Auto-scan to detect tech stack, build commands, etc.
        setScanning(true);
        void api.projects.scan(project.id).finally(() => setScanning(false));
        onCreated();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create project");
      } finally {
        setSaving(false);
      }
    },
    [name, path, onCreated],
  );

  return (
    <Card className="mx-5 mt-4 px-5 py-4">
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
              Project Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Project"
              autoFocus
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-1.5 text-sm text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
              Repository Path
            </label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/path/to/repo"
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-1.5 text-sm text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors"
            />
          </div>
          <Button type="submit" size="sm" disabled={saving || scanning || !name.trim() || !path.trim()}>
            {scanning ? "Scanning..." : saving ? "Creating..." : "Create"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
        {error && (
          <p className="mt-2 text-xs text-fennec-red-400">{error}</p>
        )}
      </form>
    </Card>
  );
}

/* ─── Project Card ──────────────────────────────────────── */

function ProjectCard({
  project,
  tasks,
  agents,
}: {
  project: Project;
  tasks: Task[];
  agents: AgentHandle[];
}) {
  const openCount = tasks.filter((t) => t.status === "open").length;
  const activeCount = tasks.filter(
    (t) => t.status === "in_progress" || t.status === "assigned",
  ).length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const activeAgents = agents.filter(
    (a) => a.taskId && tasks.some((t) => t.id === a.taskId)
  ).length;

  return (
    <Link href={`/projects/${project.id}`}>
      <Card hover className="px-5 py-4">
        <div className="mb-3 flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-medium text-text-primary">
              {project.name}
            </h3>
            <p className="mt-0.5 truncate font-mono text-xs text-text-muted/50">
              {project.repoPath}
            </p>
          </div>
        </div>

        {project.description && (
          <p className="mb-3 line-clamp-2 text-xs text-text-secondary">
            {project.description}
          </p>
        )}

        {/* Tech stack tags */}
        {(() => {
          const scan = project.config?.["scanResult"] as Record<string, unknown> | undefined;
          if (!scan) return null;
          const tags: string[] = [];
          if (scan["language"]) tags.push(String(scan["language"]));
          if (Array.isArray(scan["frameworks"])) tags.push(...(scan["frameworks"] as string[]));
          if (scan["packageManager"]) tags.push(String(scan["packageManager"]));
          if (tags.length === 0) return null;
          return (
            <div className="mb-3 flex flex-wrap gap-1">
              {tags.slice(0, 5).map((tag) => (
                <span key={tag} className="rounded-full bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-400">
                  {tag}
                </span>
              ))}
            </div>
          );
        })()}

        <div className="mt-auto flex items-center gap-3 border-t border-border-subtle pt-3">
          <StatBadge label="Open" count={openCount} color="text-text-secondary" />
          <StatBadge label="Active" count={activeCount} color="text-teal-400" />
          <StatBadge label="Done" count={doneCount} color="text-text-muted" />
          {activeAgents > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse-dot" />
              <span className="font-mono text-xs font-medium tabular-nums text-teal-400">{activeAgents}</span>
              <span className="text-[10px] text-text-muted/50">live</span>
            </div>
          )}
          <div className="flex-1" />
          <span className="font-mono text-[10px] text-text-muted/40">
            {relativeTime(project.createdAt)}
          </span>
        </div>
      </Card>
    </Link>
  );
}

/* ─── Stat Badge ────────────────────────────────────────── */

function StatBadge({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <span className={`font-mono text-xs font-medium tabular-nums ${color}`}>{count}</span>
      <span className="text-[10px] text-text-muted/50">{label}</span>
    </div>
  );
}
