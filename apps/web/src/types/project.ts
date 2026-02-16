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

export type ExecutorType = "claude" | "gemini" | "codex" | "amp" | "opencode";

export const EXECUTOR_LABELS: Record<ExecutorType, string> = {
  claude: "Claude Code",
  gemini: "Gemini CLI",
  codex: "Codex",
  amp: "Amp",
  opencode: "OpenCode",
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
