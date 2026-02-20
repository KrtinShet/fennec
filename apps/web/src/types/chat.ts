export interface MessageAttachment {
  id: string;
  name: string;
  size: number;
  type: string; // mime type
  content?: string; // text content extracted from file (for mock)
}

export interface Message {
  id: string;
  threadId: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  /** Discriminator for special message types rendered as cards */
  messageType?:
    | "text"
    | "task_proposal"
    | "requirement_summary"
    | "decision_log"
    | "task_action"
    | "sprint_action"
    | "prd_draft"
    | "sprint_plan";
  attachments?: MessageAttachment[];
}

export type ThreadStatus =
  | "active"
  | "working"
  | "awaiting_input"
  | "complete"
  | "archived"
  | "locked"
  | "deleted";

export interface Thread {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  status: ThreadStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TaskProposalTask {
  title: string;
  description: string;
  acceptance_criteria: string[];
  depends_on: string[];
  complexity: "small" | "medium" | "large";
  cost_estimate_usd?: number;
}

export interface TaskProposal {
  type: "task_proposal";
  workflow?: "tasks" | "sprint";
  sprint?: { name: string; goal: string; description?: string };
  summary: string;
  tasks: TaskProposalTask[];
  open_questions?: string[];
  /** @deprecated kept for backward compat */
  title?: string;
  /** @deprecated kept for backward compat */
  description?: string;
  projectId?: string;
  priority?: number;
}

export interface RequirementItem {
  id: number;
  text: string;
  priority?: "critical" | "high" | "medium" | "low";
}

export interface RequirementSummary {
  type: "requirement_summary";
  title: string;
  source: string;
  requirements: RequirementItem[];
}

export interface DecisionEntry {
  id: number;
  decision: string;
  rationale?: string;
  timestamp?: string;
}

export interface DecisionLog {
  type: "decision_log";
  title: string;
  decisions: DecisionEntry[];
}

/** Action card: proposed task to create */
export interface TaskAction {
  type: "task_action";
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "critical";
  tags: string[];
  reasoning: string;
}

export interface PRDSection {
  title: string;
  content: string;
  items?: string[];
}

export interface PRDDraft {
  type: "prd_draft";
  title: string;
  projectName: string;
  status: "draft" | "editing" | "approved";
  source?: string;
  sections: {
    overview: PRDSection;
    userStories: PRDSection;
    technicalRequirements: PRDSection;
    acceptanceCriteria: PRDSection;
    timeline: PRDSection;
    successMetrics: PRDSection;
  };
  generatedAt: string;
}

export interface SprintPlanTask {
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "critical";
  complexity: "small" | "medium" | "large";
  estimatedHours: number;
  tags: string[];
}

export interface SprintPlanMilestone {
  name: string;
  tasks: SprintPlanTask[];
}

export interface SprintPlan {
  type: "sprint_plan";
  sprintName: string;
  goal: string;
  startDate: string;
  endDate: string;
  milestones: SprintPlanMilestone[];
  totalTasks: number;
  totalEstimatedHours: number;
  prdTitle?: string;
}

/** Action card: proposed sprint to create */
export interface SprintAction {
  type: "sprint_action";
  name: string;
  goal: string;
  suggestedTasks: Array<{
    title: string;
    priority: "low" | "medium" | "high" | "critical";
  }>;
  startDate: string;
  endDate: string;
  reasoning: string;
}

// ─── Conversation types (thread → conversation migration) ────────────────

export type ConversationType =
  | "freeform"
  | "planning"
  | "debug"
  | "brainstorm"
  | "meeting_notes";

export type ConversationStatus =
  | "active"
  | "awaiting_input"
  | "complete"
  | "archived";

export type AgentType =
  | "claude"
  | "gemini"
  | "codex"
  | "amp"
  | "opencode"
  | "glm"
  | "minimax";

export interface Conversation {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string | null;
  type: ConversationType;
  status: ConversationStatus;
  messageCount: number;
  lastMessagePreview: string | null;
  agentType: string | null;
  agentModel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata: Record<string, unknown> | null;
  source: "web" | "cloud" | "local" | "system" | "telegram";
  createdAt: string;
}

export type ExecutionContextStatus =
  | "idle"
  | "provisioning"
  | "booting"
  | "running"
  | "waiting"
  | "complete"
  | "error"
  | "archived";

/** Client-safe subset of ExecutionContext (excludes daemonToken). */
export interface ExecutionContext {
  id: string;
  workspaceId: string;
  projectId: string | null;
  status: ExecutionContextStatus;
  sandboxId: string | null;
  sandboxProvider: "e2b" | "docker" | "daytona" | "mock" | null;
  sandboxStatus: string | null;
  bootingSubstatus: string | null;
  sessionId: string | null;
  lockedBy: string | null;
  lockType: "local" | "cloud" | null;
  lockedAt: string | null;
  featureBranch: string | null;
  headless: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Extended types (previously in mock/data.ts) ─────────────────────────

export type ThreadType =
  | "meeting_notes"
  | "brainstorm"
  | "planning"
  | "debug"
  | "freeform";

/** @deprecated Use `Conversation` instead. */
export type ExtendedThread = Conversation;
