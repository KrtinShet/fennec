export type SprintStatus = "planning" | "active" | "completed";

export interface Sprint {
  id: string;
  workspaceId: string;
  projectId: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
  taskCount?: number;
}

export interface SprintWithTasks extends Sprint {
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
  }>;
}

export const SPRINT_STATUSES: SprintStatus[] = [
  "planning",
  "active",
  "completed",
];

export const SPRINT_STATUS_LABELS: Record<SprintStatus, string> = {
  planning: "Planning",
  active: "Active",
  completed: "Completed",
};

export const SPRINT_STATUS_COLORS: Record<SprintStatus, string> = {
  planning: "bg-blue-500/20 text-blue-300",
  active: "bg-green-500/20 text-green-300",
  completed: "bg-gray-500/20 text-gray-300",
};

/** Normalize a raw sprint from the API: maps task status "completed" → "done". */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeSprint<T extends { tasks?: any[] }>(raw: T): T {
  if (!raw.tasks) return raw;
  return {
    ...raw,
    tasks: raw.tasks.map((t) => ({
      ...t,
      status: t.status === "completed" ? "done" : t.status,
    })),
  };
}
