import { apiClient } from "@/lib/client";
import { ActivityEvent, ActivityType } from "@/types/activity";

interface ApiActivityEvent {
  event_type: string;
  task_id?: string;
  project_id?: string;
  summary: string;
  detail?: string;
  timestamp: string;
}

const TYPE_MAP: Record<string, ActivityType> = {
  task_started: "task_started",
  task_completed: "task_completed",
  task_failed: "task_failed",
  task_reset: "system_event",
  discovery: "system_event",
  brain_decision: "system_event",
};

function mapEvent(raw: ApiActivityEvent, workspaceId: string): ActivityEvent {
  return {
    id: `${raw.event_type}-${raw.task_id ?? ""}-${raw.timestamp}`,
    type: TYPE_MAP[raw.event_type] ?? "system_event",
    actor: "fennec",
    timestamp: raw.timestamp,
    description: raw.summary,
    workspace_id: workspaceId,
    project_id: raw.project_id ?? "",
    data: raw.task_id
      ? { task_id: raw.task_id, project_id: raw.project_id }
      : undefined,
  };
}

export async function fetchActivityEvents(
  workspaceId: string,
): Promise<ActivityEvent[]> {
  try {
    const raw = await apiClient<ApiActivityEvent[]>(`/activity?limit=50`);
    return raw.map((e) => mapEvent(e, workspaceId));
  } catch {
    return [];
  }
}
