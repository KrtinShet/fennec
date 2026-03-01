"use client";

import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { KanbanBoard } from "@/components/views/project-cockpit/kanban-board";
import { TaskList } from "@/components/views/project-cockpit/task-list";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import Link from "next/link";
import { Button, Card, Pill } from "@/components/ui";

type ViewMode = "kanban" | "list";

export default function BoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [view, setView] = useState<ViewMode>("kanban");
  const [showImport, setShowImport] = useState(false);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* View toggle */}
      <div className="flex items-center gap-1 px-5 py-2 border-b border-border-subtle">
        <Pill active={view === "kanban"} onClick={() => setView("kanban")}>
          Board
        </Pill>
        <Pill active={view === "list"} onClick={() => setView("list")}>
          List
        </Pill>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => setShowImport(!showImport)}>
            {showImport ? "Cancel" : "Import"}
          </Button>
          <Link href={`/projects/${id}/dag`}>
            <Button size="sm" variant="ghost">DAG</Button>
          </Link>
        </div>
      </div>

      {/* Import form */}
      {showImport && (
        <ImportForm
          projectId={id}
          onDone={() => setShowImport(false)}
        />
      )}

      {/* View content */}
      {view === "kanban" ? (
        <KanbanBoard projectId={id} />
      ) : (
        <TaskList projectId={id} />
      )}
    </div>
  );
}

function ImportForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [format, setFormat] = useState<"markdown" | "yaml">("markdown");
  const [content, setContent] = useState("");
  const [importing, setImporting] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  async function handleImport() {
    if (!content.trim()) return;
    setImporting(true);
    try {
      const result = await api.tasks.import({ projectId, format, content: content.trim() });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success(`Imported ${result.imported} tasks`);
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <Card className="mx-5 mt-3 mb-2 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">Format</span>
        <Pill active={format === "markdown"} onClick={() => setFormat("markdown")}>Markdown</Pill>
        <Pill active={format === "yaml"} onClick={() => setFormat("yaml")}>YAML</Pill>
      </div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={format === "markdown"
          ? "- [ ] Task title\n- [ ] Another task\n  Description goes here"
          : "tasks:\n  - title: Task title\n    priority: high"}
        rows={6}
        className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-xs font-mono text-text-primary placeholder:text-text-muted/30 focus:border-teal-500/50 focus:outline-none resize-none"
      />
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => void handleImport()} disabled={importing || !content.trim()}>
          {importing ? "Importing..." : "Import Tasks"}
        </Button>
        <span className="text-[10px] text-text-muted/40">
          Paste markdown checkboxes or YAML task definitions
        </span>
      </div>
    </Card>
  );
}
