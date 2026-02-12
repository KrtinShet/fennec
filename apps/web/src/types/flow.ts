// ─── Flow Types ─────────────────────────────────────────────────────────────
// Hybrid AI automation system: templates define pipeline, AI executes within steps.

export type FlowStatus = "active" | "disabled" | "draft";

// ─── Triggers ───────────────────────────────────────────────────────────────

export type TriggerType = "event" | "schedule" | "manual";

export type EventType =
  | "pr_opened"
  | "pr_updated"
  | "pr_merged"
  | "push"
  | "issue_opened";

export interface TriggerConfig {
  type: TriggerType;
  // Event triggers
  event?: EventType;
  repo?: string;
  branches?: string[];
  // Schedule triggers
  cron?: string; // e.g., "0 9 * * *"
}

// ─── Steps ──────────────────────────────────────────────────────────────────

export type StepType = "action" | "condition" | "ai_step";

export type AIPersona =
  | "pr_reviewer"
  | "bug_analyst"
  | "sprint_analyst"
  | "general";

export type ActionType =
  | "fetch_pr_diff"
  | "fetch_ci_results"
  | "post_github_comment"
  | "create_github_issue"
  | "trigger_github_action"
  | "notify_activity_feed"
  | "gather_sprint_data"
  | "save_retrospective";

export type OutputFormat =
  | "review_comments"
  | "bug_tickets"
  | "summary"
  | "structured_json";

export interface FlowStepCondition {
  field: string;
  operator: "eq" | "neq" | "gt" | "lt" | "contains";
  value: string;
  on_true: string; // step id
  on_false: string; // step id
}

export interface FlowStepAIConfig {
  persona: AIPersona;
  default_instructions: string;
  custom_instructions: string;
  output_format: OutputFormat;
}

export interface FlowStep {
  id: string;
  type: StepType;
  label: string;
  order: number;
  action?: ActionType;
  condition?: FlowStepCondition;
  ai_config?: FlowStepAIConfig;
}

// ─── Flow ───────────────────────────────────────────────────────────────────

export interface Flow {
  id: string;
  workspace_id: string;
  project_id: string;
  name: string;
  description: string;
  status: FlowStatus;
  trigger: TriggerConfig;
  steps: FlowStep[];
  approval_gate_enabled: boolean;
  template_id: string;
  created_at: string;
  updated_at: string;
  total_runs: number;
  last_run_at: string | null;
}

// ─── Flow Runs ──────────────────────────────────────────────────────────────

export type RunStatus =
  | "running"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "failed"
  | "completed";

export interface StepResult {
  step_id: string;
  status: "success" | "failed" | "skipped";
  output: unknown;
  started_at: string;
  completed_at: string;
  duration_ms: number;
}

export interface FlowRunApproval {
  summary: string;
  proposed_actions: unknown[];
  decision: "pending" | "approved" | "rejected";
  decided_at: string | null;
  decided_by: string | null;
  chat_thread_id: string | null;
}

export interface FlowRunTriggerContext {
  type: TriggerType;
  // Event context
  pr_number?: number;
  pr_title?: string;
  commit_sha?: string;
  repo?: string;
  // Schedule context
  scheduled_at?: string;
  // Manual context
  triggered_by?: string;
}

export interface FlowRun {
  id: string;
  flow_id: string;
  status: RunStatus;
  trigger_context: FlowRunTriggerContext;
  step_results: StepResult[];
  approval?: FlowRunApproval;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
}

// ─── Templates ──────────────────────────────────────────────────────────────

export type FlowCategory =
  | "code_review"
  | "testing"
  | "deployment"
  | "project_management";

export interface FlowTemplate {
  id: string;
  name: string;
  description: string;
  trigger: TriggerConfig;
  steps: FlowStep[];
  approval_gate_enabled: boolean;
  category: FlowCategory;
}
