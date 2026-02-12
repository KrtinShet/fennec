export interface ProjectRepository {
  id: string;
  url: string;
  branch: string;
  label: string;
  path: string;
}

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
