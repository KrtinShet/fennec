/**
 * TaskStatus matches the DB enum in packages/db/src/schema/task.ts (task_status).
 * DB values: pending, queued, running, completed, failed
 */
export type TaskStatus =
  | "pending"
  | "queued"
  | "running"
  | "completed"
  | "failed";

/**
 * TaskPriority matches the DB enum in packages/db/src/schema/task.ts (task_priority).
 * DB values: low, medium, high, critical
 */
export type TaskPriority = "low" | "medium" | "high" | "critical";

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  workspaceId: string;
  threadId: string | null;
  projectId: string | null;
  sprintId: string | null;
  agentModel: string | null;
  acceptanceCriteria: string | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}
