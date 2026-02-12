export type SprintStatus = "planning" | "active" | "completed";

export interface Sprint {
  id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
  task_count?: number;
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
