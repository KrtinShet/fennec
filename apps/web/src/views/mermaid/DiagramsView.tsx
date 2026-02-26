import { useCallback, useState } from "react";
import { DiagramEditor } from "../../components/DiagramEditor.js";
import { MermaidRenderer } from "../../components/MermaidRenderer.js";
import { ArchitectureView } from "../architecture/ArchitectureView.js";
import { api } from "../../lib/api.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useTasks } from "../../hooks/useDaemon.js";
import { relativeTime } from "../../lib/format.js";
import type { Diagram, DiagramType, Project } from "../../lib/types.js";
import { Button, Tabs, EmptyState, Card } from "../../components/ui/index.js";

const DIAGRAM_TABS = [
  { id: "list", label: "Diagrams" },
  { id: "editor", label: "Editor" },
  { id: "architecture", label: "Architecture" },
] as const;

type Tab = (typeof DIAGRAM_TABS)[number]["id"];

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
      <div className="flex items-center justify-between border-b border-charcoal-50/20 px-4">
        <Tabs
          tabs={DIAGRAM_TABS.map((t) => ({ ...t }))}
          active={tab}
          onChange={(id) => setTab(id as Tab)}
        />
        {tab === "list" && (
          <Button variant="secondary" size="sm" onClick={handleNew}>
            + New Diagram
          </Button>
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
            <div className="flex items-center gap-2 border-b border-charcoal-50/20 px-4 py-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
                Project
              </span>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-2.5 py-1 text-xs text-cream-300"
              >
                <option value="">Select a project...</option>
                {projectList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {!selectedProjectId && (
                <span className="text-[10px] text-fennec-red-400">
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
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          title="No diagrams yet"
          description="Create a new diagram or view the system architecture"
        />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-6">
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
    <Card className="group flex flex-col transition-colors hover:bg-charcoal-100">
      {/* Diagram preview */}
      <div className="h-40 overflow-hidden border-b border-charcoal-50/10 p-2">
        <MermaidRenderer content={diagram.content} className="h-full scale-75" />
      </div>

      {/* Info */}
      <div className="flex items-center gap-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-cream-200">
            {diagram.title}
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-cream-500/50">
            {diagram.type} · {relativeTime(diagram.updatedAt)}
          </p>
        </div>
        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={onEdit}
            className="rounded-lg px-2 py-1 text-xs text-cream-400 transition-colors hover:bg-charcoal-200 hover:text-cream-200"
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg px-2 py-1 text-xs text-fennec-red-400 transition-colors hover:bg-fennec-red-900/20"
          >
            Delete
          </button>
        </div>
      </div>
    </Card>
  );
}
