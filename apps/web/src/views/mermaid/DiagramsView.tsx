import { useCallback, useState } from "react";
import { DiagramEditor } from "../../components/DiagramEditor.js";
import { MermaidRenderer } from "../../components/MermaidRenderer.js";
import { ArchitectureView } from "../architecture/ArchitectureView.js";
import { api } from "../../lib/api.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useTasks } from "../../hooks/useDaemon.js";
import type { Diagram, DiagramType, Project } from "../../lib/types.js";

type Tab = "list" | "editor" | "architecture";

export function DiagramsView() {
  const [tab, setTab] = useState<Tab>("list");
  const [editingDiagram, setEditingDiagram] = useState<Diagram | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  const { data: diagrams, refetch: refetchDiagrams } = usePolling(
    () => api.diagrams.list(),
    10_000,
  );
  const { data: projects } = usePolling(() => api.projects.list(), 15_000);
  const { tasks } = useTasks();

  const projectList = (projects as Project[] | null) ?? [];

  const handleNew = useCallback(() => {
    setEditingDiagram(null);
    setTab("editor");
  }, []);

  const handleEdit = useCallback((diagram: Diagram) => {
    setEditingDiagram(diagram);
    setTab("editor");
  }, []);

  const handleSave = useCallback(
    async (data: { title: string; type: DiagramType; content: string }) => {
      const projectId = editingDiagram?.projectId ?? selectedProjectId;
      if (!projectId) return;
      setSaving(true);
      try {
        if (editingDiagram) {
          await api.diagrams.update(editingDiagram.id, data);
        } else {
          await api.diagrams.create({ ...data, projectId });
        }
        await refetchDiagrams();
        setTab("list");
      } catch {
        // Error handled by api layer
      } finally {
        setSaving(false);
      }
    },
    [editingDiagram, selectedProjectId, refetchDiagrams],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await api.diagrams.delete(id);
        await refetchDiagrams();
      } catch {
        // Error handled by api layer
      }
    },
    [refetchDiagrams],
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Tab bar */}
      <div className="flex items-center gap-1 border-b border-zinc-800 px-4">
        <TabButton active={tab === "list"} onClick={() => setTab("list")}>
          Diagrams
        </TabButton>
        <TabButton active={tab === "editor"} onClick={() => setTab("editor")}>
          {editingDiagram ? "Edit" : "New"}
        </TabButton>
        <TabButton
          active={tab === "architecture"}
          onClick={() => setTab("architecture")}
        >
          Architecture
        </TabButton>
        <div className="flex-1" />
        {tab === "list" && (
          <button
            onClick={handleNew}
            className="my-1 rounded bg-amber-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-amber-500"
          >
            + New Diagram
          </button>
        )}
      </div>

      {/* Content */}
      {tab === "list" && (
        <DiagramList
          diagrams={(diagrams as Diagram[] | null) ?? []}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}
      {tab === "editor" && (
        <>
          {!editingDiagram && (
            <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Project
              </span>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300"
              >
                <option value="">Select a project...</option>
                {projectList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {!selectedProjectId && (
                <span className="text-[10px] text-amber-500">
                  Required to save
                </span>
              )}
            </div>
          )}
          <DiagramEditor
            key={editingDiagram?.id ?? "new"}
            initialContent={editingDiagram?.content}
            initialTitle={editingDiagram?.title}
            initialType={editingDiagram?.type}
            onSave={handleSave}
            saving={saving || (!editingDiagram && !selectedProjectId)}
          />
        </>
      )}
      {tab === "architecture" && (
        <ArchitectureView
          projects={(projects as Project[] | null) ?? []}
          tasks={tasks ?? []}
        />
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
        active
          ? "border-amber-500 text-zinc-200"
          : "border-transparent text-zinc-500 hover:text-zinc-300"
      }`}
    >
      {children}
    </button>
  );
}

function DiagramList({
  diagrams,
  onEdit,
  onDelete,
}: {
  diagrams: Diagram[];
  onEdit: (d: Diagram) => void;
  onDelete: (id: string) => void;
}) {
  if (diagrams.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <p className="text-sm text-zinc-500">No diagrams yet</p>
        <p className="text-xs text-zinc-600">
          Create a new diagram or view the system architecture
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {diagrams.map((diagram) => (
          <DiagramCard
            key={diagram.id}
            diagram={diagram}
            onEdit={() => onEdit(diagram)}
            onDelete={() => onDelete(diagram.id)}
          />
        ))}
      </div>
    </div>
  );
}

function DiagramCard({
  diagram,
  onEdit,
  onDelete,
}: {
  diagram: Diagram;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/50 transition-colors hover:border-zinc-700">
      {/* Diagram preview (compact) */}
      <div className="h-40 overflow-hidden border-b border-zinc-800 p-2">
        <MermaidRenderer content={diagram.content} className="h-full scale-75" />
      </div>

      {/* Info */}
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="flex-1 min-w-0">
          <h3 className="truncate text-sm font-medium text-zinc-200">
            {diagram.title}
          </h3>
          <p className="text-xs text-zinc-500">
            {diagram.type} | {new Date(diagram.updatedAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={onEdit}
            className="rounded px-2 py-1 text-xs text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            className="rounded px-2 py-1 text-xs text-red-400 transition-colors hover:bg-red-950/50 hover:text-red-300"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
