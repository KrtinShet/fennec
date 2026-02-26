import { useCallback, useState } from "react";
import { api } from "../../lib/api.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useTasks } from "../../hooks/useDaemon.js";
import type { Project, Task } from "../../lib/types.js";

export function ProjectsView() {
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
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
        <span className="text-xs text-zinc-500">
          {projectList.length} project{projectList.length !== 1 ? "s" : ""}
        </span>
        <button
          onClick={() => setShowForm(true)}
          className="rounded bg-amber-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-amber-500"
        >
          + New Project
        </button>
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
        <div className="flex flex-1 flex-col items-center justify-center gap-2">
          <p className="text-sm text-zinc-500">No projects registered</p>
          <p className="text-xs text-zinc-600">
            Create a project to start tracking tasks and diagrams
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-2 rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-500"
          >
            Create your first project
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {projectList.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                tasks={(tasks ?? []).filter((t) => t.projectId === project.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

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
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="border-b border-zinc-800 bg-zinc-900/50 px-4 py-3"
    >
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Project Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="My Project"
            autoFocus
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-600"
          />
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Repository Path
          </label>
          <input
            type="text"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/path/to/repo"
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-600"
          />
        </div>
        <button
          type="submit"
          disabled={saving || !name.trim() || !path.trim()}
          className="rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-500 disabled:opacity-40"
        >
          {saving ? "Creating..." : "Create"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
        >
          Cancel
        </button>
      </div>
      {error && (
        <p className="mt-2 text-xs text-red-400">{error}</p>
      )}
    </form>
  );
}

function ProjectCard({
  project,
  tasks,
}: {
  project: Project;
  tasks: Task[];
}) {
  const openCount = tasks.filter((t) => t.status === "open").length;
  const activeCount = tasks.filter(
    (t) => t.status === "in_progress" || t.status === "assigned",
  ).length;
  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 transition-colors hover:border-zinc-700">
      <div className="mb-3 flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-zinc-200">
            {project.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-zinc-500 font-mono">
            {project.repoPath}
          </p>
        </div>
      </div>

      {project.description && (
        <p className="mb-3 line-clamp-2 text-xs text-zinc-400">
          {project.description}
        </p>
      )}

      {/* Task stats */}
      <div className="mt-auto flex items-center gap-3 border-t border-zinc-800 pt-3">
        <StatBadge label="Open" count={openCount} color="text-blue-400" />
        <StatBadge label="Active" count={activeCount} color="text-amber-400" />
        <StatBadge label="Done" count={doneCount} color="text-green-400" />
        <div className="flex-1" />
        <span className="text-[10px] text-zinc-600">
          {new Date(project.createdAt).toLocaleDateString()}
        </span>
      </div>
    </div>
  );
}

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
      <span className={`text-xs font-medium ${color}`}>{count}</span>
      <span className="text-[10px] text-zinc-600">{label}</span>
    </div>
  );
}
