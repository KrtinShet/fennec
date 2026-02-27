"use client";

import { use, useState } from "react";
import { KanbanBoard } from "@/components/views/project-cockpit/kanban-board";
import { TaskList } from "@/components/views/project-cockpit/task-list";
import { Pill } from "@/components/ui";

type ViewMode = "kanban" | "list";

export default function BoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [view, setView] = useState<ViewMode>("kanban");

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* View toggle */}
      <div className="flex items-center gap-1 px-5 py-2 border-b border-charcoal-50/10">
        <Pill active={view === "kanban"} onClick={() => setView("kanban")}>
          Board
        </Pill>
        <Pill active={view === "list"} onClick={() => setView("list")}>
          List
        </Pill>
      </div>

      {/* View content */}
      {view === "kanban" ? (
        <KanbanBoard projectId={id} />
      ) : (
        <TaskList projectId={id} />
      )}
    </div>
  );
}
