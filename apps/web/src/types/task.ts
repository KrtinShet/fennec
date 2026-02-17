export type TaskStatus =
  | "pending"
  | "queued"
  | "running"
  | "done"
  | "failed"
  | "blocked"
  | "cancelled";

export type TaskPriority = "low" | "medium" | "high" | "critical";

export type AgentHarness = "claude" | "gemini" | "codex" | "amp" | "opencode";

export interface Task {
  id: string;
  project_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  priority_raw: number;
  tags: string[];
  deps: string[];
  criteria: string[];
  execution_target?: string;
  source?: string;
  cost_usd?: number;
  error_message?: string | null;
  created_at?: string | null;
  completed_at?: string | null;
  model?: string;
  agentHarness?: AgentHarness;
  threadId?: string | null;
}

export const TASK_STATUSES: TaskStatus[] = [
  "pending",
  "queued",
  "running",
  "done",
  "failed",
  "blocked",
  "cancelled",
];

// Statuses shown as kanban columns
export const KANBAN_STATUSES: TaskStatus[] = [
  "pending",
  "running",
  "done",
  "failed",
];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  queued: "Queued",
  running: "Running",
  done: "Done",
  failed: "Failed",
  blocked: "Blocked",
  cancelled: "Cancelled",
};

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "bg-slate-500/20 text-slate-700 dark:text-slate-300",
  medium: "bg-blue-500/20 text-blue-700 dark:text-blue-300",
  high: "bg-orange-500/20 text-orange-700 dark:text-orange-300",
  critical: "bg-red-500/20 text-red-700 dark:text-red-300",
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  pending: "bg-gray-500/20 text-gray-700 dark:text-gray-300",
  queued: "bg-gray-500/20 text-gray-700 dark:text-gray-300",
  running: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-300",
  done: "bg-green-500/20 text-green-700 dark:text-green-300",
  failed: "bg-red-500/20 text-red-700 dark:text-red-300",
  blocked: "bg-orange-500/20 text-orange-700 dark:text-orange-300",
  cancelled: "bg-gray-500/20 text-gray-600 dark:text-gray-400",
};

/** Map API integer priority (1-10) to display string. */
export function priorityFromInt(p: number): TaskPriority {
  if (p <= 2) return "critical";
  if (p <= 4) return "high";
  if (p <= 6) return "medium";
  return "low";
}

/** Map display priority string to API integer. */
export function priorityToInt(p: TaskPriority): number {
  switch (p) {
    case "critical":
      return 1;
    case "high":
      return 3;
    case "medium":
      return 5;
    case "low":
      return 7;
  }
}

/** Map DB status "completed" to frontend "done". */
function normalizeStatus(s: string | undefined | null): TaskStatus {
  if (!s) return "pending";
  if (s === "completed") return "done";
  return s as TaskStatus;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeTask(raw: any): Task {
  const priorityVal = typeof raw.priority === "number" ? raw.priority : 5;
  return {
    id: raw.id,
    project_id: raw.project_id ?? raw.projectId ?? "",
    title: raw.title ?? "",
    description: raw.description ?? "",
    status: normalizeStatus(raw.status),
    priority:
      typeof raw.priority === "string"
        ? (raw.priority as TaskPriority)
        : priorityFromInt(priorityVal),
    priority_raw: priorityVal,
    tags: raw.tags ?? [],
    deps: raw.dependencies ?? raw.deps ?? [],
    criteria:
      raw.acceptance_criteria ?? raw.acceptanceCriteria ?? raw.criteria ?? [],
    execution_target: raw.execution_target ?? raw.executionTarget,
    source: raw.source,
    cost_usd:
      raw.cost_usd ??
      (raw.actualCost != null ? Number(raw.actualCost) : undefined),
    error_message: raw.error_message ?? raw.errorMessage,
    created_at: raw.created_at ?? raw.createdAt,
    completed_at: raw.completed_at ?? raw.completedAt,
    model: raw.model ?? raw.agentModel,
    agentHarness: raw.agentHarness ?? raw.agent_harness,
    threadId: raw.threadId ?? raw.thread_id ?? null,
  };
}
