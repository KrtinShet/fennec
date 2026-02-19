export type ActivityType =
  | "task_started"
  | "task_completed"
  | "task_failed"
  | "system_event";

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  actor: string;
  timestamp: string; // ISO 8601
  description: string;
  workspace_id: string;
  project_id: string;
  data?: Record<string, unknown>;
}

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  task_started: "Task Started",
  task_completed: "Task Completed",
  task_failed: "Task Failed",
  system_event: "System",
};

export type ActivityFilter = "all" | "tasks" | "sprints" | "costs" | "system";
