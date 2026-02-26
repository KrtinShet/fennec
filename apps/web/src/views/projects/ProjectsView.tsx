import { useCallback, useState } from "react";
import { api } from "../../lib/api.js";
import type { Project, Task } from "../../lib/types.js";
import { relativeTime } from "../../lib/format.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useTasks } from "../../hooks/useDaemon.js";
import { Card, Button, SectionHeader, EmptyState } from "../../components/ui/index.js";

/* ─── Props ─────────────────────────────────────────────── */

interface ProjectsViewProps {
  onProjectSelect?: (project: Project) => void;
}

/* ─── Projects View ─────────────────────────────────────── */

export function ProjectsView({ onProjectSelect }: ProjectsViewProps) {
  const { data: projects, refetch } = usePolling(() => api.projects.list(), 10_000);
  const { tasks } = useTasks();
  const [showForm, setShowForm] = useState(false);

  const handleCreated = useCallback(() => {
    setShowForm(false);
    void refetch();
  }, [refetch]);

  const projectList = (projects as Project[] | null) ?? [];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-charcoal-50/20 px-5 py-3">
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
                onClick={() => onProjectSelect?.(project)}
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

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim() || !path.trim()) return;
      setSaving(true);
      setError(null);
      try {
        await api.projects.create({ name: name.trim(), path: path.trim() });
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
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-cream-500">
              Project Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Project"
              autoFocus
              className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-1.5 text-sm text-cream-200 placeholder-cream-500/30 outline-none focus:border-teal-500/50 transition-colors"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-cream-500">
              Repository Path
            </label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/path/to/repo"
              className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-1.5 text-sm text-cream-200 placeholder-cream-500/30 outline-none focus:border-teal-500/50 transition-colors"
            />
          </div>
          <Button type="submit" size="sm" disabled={saving || !name.trim() || !path.trim()}>
            {saving ? "Creating..." : "Create"}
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
  onClick,
}: {
  project: Project;
  tasks: Task[];
  onClick: () => void;
}) {
  const openCount = tasks.filter((t) => t.status === "open").length;
  const activeCount = tasks.filter(
    (t) => t.status === "in_progress" || t.status === "assigned",
  ).length;
  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <Card hover className="px-5 py-4" onClick={onClick}>
      <div className="mb-3 flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-cream-100">
            {project.name}
          </h3>
          <p className="mt-0.5 truncate font-mono text-xs text-cream-500/50">
            {project.repoPath}
          </p>
        </div>
      </div>

      {project.description && (
        <p className="mb-3 line-clamp-2 text-xs text-cream-400">
          {project.description}
        </p>
      )}

      <div className="mt-auto flex items-center gap-3 border-t border-charcoal-50/15 pt-3">
        <StatBadge label="Open" count={openCount} color="text-cream-300" />
        <StatBadge label="Active" count={activeCount} color="text-teal-400" />
        <StatBadge label="Done" count={doneCount} color="text-cream-500" />
        <div className="flex-1" />
        <span className="font-mono text-[10px] text-cream-500/40">
          {relativeTime(project.createdAt)}
        </span>
      </div>
    </Card>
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
      <span className="text-[10px] text-cream-500/50">{label}</span>
    </div>
  );
}
