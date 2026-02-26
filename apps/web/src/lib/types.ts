/* ─── Task ──────────────────────────────────────────────── */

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

/* ─── Project ───────────────────────────────────────────── */

export interface Project {
  id: string;
  name: string;
  description: string | null;
  repoPath: string;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/* ─── Agent ─────────────────────────────────────────────── */

export interface AgentHandle {
  sessionId: string;
  pid?: number;
  taskId?: string;
  status?: string;
  startedAt?: number;
}

/* ─── Health ────────────────────────────────────────────── */

export interface HealthStatus {
  status: string;
  pid: number;
  uptime: number;
  activeAgents: number;
}

/* ─── Events ────────────────────────────────────────────── */

export interface DaemonEvent {
  event: string;
  data: Record<string, unknown>;
  ts: number;
}

export interface EventRecord {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

/* ─── Diagram ───────────────────────────────────────────── */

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

/* ─── Costs ─────────────────────────────────────────────── */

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

/* ─── Ideas ─────────────────────────────────────────────── */

export type IdeaStatus = "open" | "elaborating" | "proposal_created" | "completed" | "closed";

export interface Idea {
  id: string;
  projectId: string;
  title: string;
  content: string | null;
  status: IdeaStatus;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ─── Elaboration ───────────────────────────────────────── */

export interface ElaborationOption {
  id: string;
  label: string;
}

export interface ElaborationAnswer {
  id: string;
  questionId: string;
  selectedOption: string | null;
  customText: string | null;
  answeredAt: string;
}

export interface ElaborationQuestion {
  id: string;
  roundId: string;
  text: string;
  category: string;
  required: boolean;
  options: ElaborationOption[] | null;
  sortOrder: number;
  answer: ElaborationAnswer | null;
}

export interface ElaborationRound {
  id: string;
  ideaId: string;
  depth: "minimal" | "standard" | "comprehensive";
  status: "active" | "answered" | "validated" | "resolved";
  createdAt: string;
  questions: ElaborationQuestion[];
}

export interface ElaborationData {
  ideaId: string;
  rounds: ElaborationRound[];
}

/* ─── Proposals ─────────────────────────────────────────── */

export type ProposalStatus = "draft" | "pending" | "approved" | "rejected";

export interface Proposal {
  id: string;
  projectId: string;
  ideaId: string | null;
  title: string;
  description: string | null;
  status: ProposalStatus;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ─── Workflows ─────────────────────────────────────────── */

export interface WorkflowStep {
  name: string;
  status: string;
  enteredAt?: string;
  completedAt?: string;
}

export interface WorkflowInstance {
  id: string;
  taskId: string;
  projectId: string;
  type: "full" | "light";
  status: string;
  currentStep: string | null;
  steps: WorkflowStep[];
  createdAt: string;
  updatedAt: string;
}

/* ─── Decisions ─────────────────────────────────────────── */

export interface Decision {
  id: string;
  projectId: string;
  title: string;
  rationale: string | null;
  context: string | null;
  createdAt: string;
}

/* ─── Knowledge ─────────────────────────────────────────── */

export interface KnowledgeSearchResult {
  id: string;
  projectId: string;
  type: string;
  content: string;
  metadata: Record<string, unknown>;
  score?: number;
  createdAt: string;
}

/* ─── Execution ─────────────────────────────────────────── */

export interface ExecutionStatus {
  taskId: string;
  status: string;
  sessionId?: string;
  startedAt?: string;
}

/* ─── Constants ─────────────────────────────────────────── */

export const KANBAN_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];

/* ─── Panels ───────────────────────────────────────────── */

export type PanelType = "none" | "agent-theater" | "task-detail" | "idea-wizard" | "create-task";

export interface PanelState {
  type: PanelType;
  sessionId?: string;  // for agent-theater
  taskId?: string;     // for task-detail
  ideaId?: string;     // for idea-wizard
  projectId?: string;  // for create-task, idea-wizard
}

/* ─── Attention ────────────────────────────────────────── */

export interface AttentionItem {
  id: string;
  type: "stuck-agent" | "pending-review" | "proposal-review" | "ci-failed" | "blocked-task";
  urgency: "critical" | "high" | "medium";
  title: string;
  subtitle: string;
  entityId: string;
  timestamp: number;
}

/* ─── Agent Messages ───────────────────────────────────── */

export type AgentMessageType = "text" | "tool-call" | "tool-result" | "error" | "status";

export interface ParsedAgentMessage {
  type: AgentMessageType;
  content: string;
  toolName?: string;
  timestamp: number;
}

/* ─── View / Route ──────────────────────────────────────── */

export type View = "mission-control" | "project-cockpit" | "projects" | "settings";
