"use client";

import { useTaskTimeline } from "@/hooks/use-observability";
import { TaskTimelineDetail } from "@/components/views/observability/task-timeline-detail";

interface TaskTimelinePanelProps {
  taskId?: string;
  [key: string]: unknown;
}

export function TaskTimelinePanel({ taskId }: TaskTimelinePanelProps) {
  const { data, isLoading } = useTaskTimeline(taskId ?? null);

  return (
    <div className="p-4">
      <TaskTimelineDetail data={data} isLoading={isLoading} />
    </div>
  );
}
