"use client";

import { use } from "react";
import { KanbanBoard } from "@/components/views/project-cockpit/kanban-board";

export default function BoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <KanbanBoard projectId={id} />;
}
