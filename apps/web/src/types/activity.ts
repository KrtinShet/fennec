export type ActivityType =
  | "task_started"
  | "task_completed"
  | "task_failed"
  | "system_event"
  | "flow_run_started"
  | "flow_run_completed"
  | "flow_run_failed"
  | "flow_approval_pending";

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
  flow_run_started: "Flow Started",
  flow_run_completed: "Flow Completed",
  flow_run_failed: "Flow Failed",
  flow_approval_pending: "Approval Pending",
};

export type ActivityFilter =
  | "all"
  | "tasks"
  | "sprints"
  | "costs"
  | "system"
  | "flows";
