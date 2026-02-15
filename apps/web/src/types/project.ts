export interface Project {
  id: string;
  name: string;
  path: string;
  priority: number;
  active?: boolean;
  executor?: string;
  model?: string;
  codex_model?: string;
}

export type ExecutorType = "claude_code" | "codex";

export const EXECUTOR_LABELS: Record<ExecutorType, string> = {
  claude_code: "Claude Code",
  codex: "Codex",
};

export interface ExtendedProject extends Project {
  workspace_id: string;
  description: string;
  languages: string[];
  task_count: number;
  running_tasks: number;
  status: "active" | "idle" | "error";
  cost_usd: number;
}
