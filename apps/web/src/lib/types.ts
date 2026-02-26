export type TaskStatus = "open" | "assigned" | "in_progress" | "review" | "done" | "closed";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  workflowType: "full" | "light";
  acceptanceCriteria: string | null;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  repoPath: string;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AgentHandle {
  sessionId: string;
  pid?: number;
}

export interface HealthStatus {
  status: string;
  pid: number;
  uptime: number;
  activeAgents: number;
}

export interface DaemonEvent {
  event: string;
  data: Record<string, unknown>;
  ts: number;
}

export type DiagramType = "flowchart" | "sequence" | "classDiagram" | "erDiagram" | "architecture";

export interface Diagram {
  id: string;
  projectId: string;
  title: string;
  type: DiagramType;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CostSummary {
  totalCost: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  eventCount: number;
  byProject?: {
    projectId: string;
    projectName?: string;
    totalCost: number;
  }[];
}

export interface CostBreakdownItem {
  taskId: string;
  taskTitle?: string;
  projectId?: string;
  projectName?: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
}

export const KANBAN_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];
