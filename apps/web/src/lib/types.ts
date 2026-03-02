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
  groupId: string | null;
  agentPlugin: string | null;
  runtimePlugin: string | null;
  workspacePlugin: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ─── Plugins ──────────────────────────────────────────── */

export interface PluginInfo {
  name: string;
  version: string;
  isDefault: boolean;
}

export type PluginSlotMap = Record<string, PluginInfo[]>;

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
  authEnabled: boolean;
}

/* ─── Auth ──────────────────────────────────────────────── */

export type Role = "viewer" | "developer" | "admin" | "owner";

export const ROLE_HIERARCHY: Record<Role, number> = {
  viewer: 0,
  developer: 1,
  admin: 2,
  owner: 3,
};

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  orgId: string;
  role: Role;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrgMember {
  id: string;
  orgId: string;
  userId: string;
  email: string;
  name: string;
  role: Role;
  joinedAt: string;
}

export interface ApiKey {
  id: string;
  orgId: string;
  name: string;
  prefix: string;
  createdBy: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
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
  totalCost: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  eventCount: number;
}

export interface CostBreakdownItem {
  taskId: string;
  taskTitle: string;
  totalCost: string;
  eventCount: number;
}

/* ─── Task Groups ──────────────────────────────────────── */

export type TaskGroupStatus = "open" | "executing" | "completed" | "failed";

export interface TaskGroup {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskGroupStatus;
  proposalId: string | null;
  branchName: string | null;
  prUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskGroupWithTasks extends TaskGroup {
  tasks: Task[];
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
  streamUrl?: string;
}

export type ExecutionStage =
  | "queued"
  | "creating_workspace"
  | "building_context"
  | "spawning_agent"
  | "running"
  | "verifying"
  | "committing"
  | "creating_pr"
  | "completed"
  | "failed";

export interface ParsedMessage {
  type: "assistant" | "tool_use" | "tool_result" | "system" | "unknown";
  content: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  filePath?: string;
  command?: string;
}

export interface AgentSession {
  id: string;
  taskId: string;
  agentPlugin: string;
  status: "active" | "idle" | "stuck" | "completed" | "errored";
  pid: number | null;
  startedAt: string;
  endedAt: string | null;
}

export interface AgentMessage {
  id: number;
  sessionId: string;
  role: "agent" | "system" | "user";
  content: string;
  timestamp: string;
}

export type ActivityState = "active" | "idle" | "stuck" | "exited";

export interface AgentStatus {
  sessionId: string;
  state: ActivityState;
  taskId?: string;
  taskTitle?: string;
  isExecution: boolean;
  elapsed: number;
  toolCallCount: number;
  filesModified: number;
}

/* ─── Chat ──────────────────────────────────────────────── */

export type ChatMessageRole = "user" | "assistant" | "system" | "tool_use" | "tool_result";
export type ChatThreadMode = "planning" | "execution";
export type ComplexityLevel = "trivial" | "simple" | "standard" | "critical";

export interface ClassificationResult {
  level: ComplexityLevel;
  confidence: number;
  reason: string;
}

export interface ChatThread {
  id: string;
  projectId: string | null;
  title: string;
  mode: ChatThreadMode;
  claudeSessionId: string | null;
  metadata: Record<string, unknown>;
  agentPlugin: string | null;
  runtimePlugin: string | null;
  workspacePlugin: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  role: ChatMessageRole;
  content: string;
  toolName: string | null;
  toolCallId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

/* ─── Attention ─────────────────────────────────────────── */

export interface AttentionItem {
  id: string;
  type: "stuck-agent" | "pending-review" | "proposal-review" | "ci-failed" | "blocked-task";
  urgency: "critical" | "high" | "medium";
  title: string;
  subtitle: string;
  entityId: string;
  timestamp: number;
}

/* ─── Decomposition ────────────────────────────────────── */

export type DecompositionStrategy = "parallel" | "sequential" | "auto";

export type DecompositionStage = "running" | "exploring" | "parsing" | "completed" | "failed";

export interface PlannedTask {
  id: string;
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  acceptanceCriteria: string;
  fileScope: string[];
  dependsOn: string[];
  parallelGroup: number;
}

export interface DecompositionPlan {
  projectId: string;
  intent: string;
  strategy: DecompositionStrategy;
  tasks: PlannedTask[];
  rationale: string;
  estimatedComplexity: string;
  warnings: string[];
}

export interface MaterializationResult {
  groupId: string;
  tasks: Array<{ id: string; title: string; localId: string }>;
  dependenciesCreated: number;
  decisionId: string;
}

/* ─── Notifications ────────────────────────────────────── */

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  metadata: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

/* ─── Constants ─────────────────────────────────────────── */

export const KANBAN_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "assigned", label: "Assigned" },
  { id: "in_progress", label: "In Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];

/* ─── Missions ─────────────────────────────────────────── */

export type MissionStatus = "planning" | "approved" | "executing" | "paused" | "validating" | "completed" | "failed";
export type MilestoneStatus = "pending" | "executing" | "validating" | "passed" | "failed";

export interface MissionProgress {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  currentMilestone: number;
  originalTasks: number;
  followUpTasks: number;
}

export interface MissionMilestone {
  id: string;
  missionId: string;
  index: number;
  title: string;
  status: MilestoneStatus;
  taskIds: string[] | null;
  validationResult: {
    passed: boolean;
    buildOutput?: string;
    testOutput?: string;
    errors?: string[];
    warnings?: string[];
  } | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface MissionEvent {
  id: string;
  missionId: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface Mission {
  id: string;
  projectId: string;
  title: string;
  intent: string;
  strategy: string;
  status: MissionStatus;
  groupId: string | null;
  config: Record<string, unknown>;
  progress: MissionProgress | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MissionWithDetails extends Mission {
  milestones: MissionMilestone[];
  events: MissionEvent[];
}

/* ─── Observability ────────────────────────────────────── */

export interface DashboardMetrics {
  tasksByStatus: Record<string, number>;
  tasksByPriority: Record<string, number>;
  totalTasks: number;
  completionRate: number;
  avgCycleTimeMs: number | null;
  medianCycleTimeMs: number | null;
  activeAgentCount: number;
  totalSessionsToday: number;
  avgSessionDurationMs: number | null;
  totalCostToday: string;
  totalCostThisWeek: string;
  pendingTaskCount: number;
  blockedTaskCount: number;
  tasksCompletedLast7Days: number;
  tasksCreatedLast7Days: number;
}

export interface AgentWorkloadEntry {
  agentPlugin: string;
  activeSessions: number;
  totalSessionsToday: number;
  avgDurationMs: number | null;
  totalCost: string;
  currentTasks: Array<{
    taskId: string;
    taskTitle: string;
    stage: string;
    startedAt: string;
    durationSoFar: number;
  }>;
}

export interface TaskTimelineResult {
  taskId: string;
  taskTitle: string;
  status: string;
  totalDurationMs: number;
  attempt: number;
  stages: Array<{
    stage: string;
    enteredAt: string;
    exitedAt: string | null;
    durationMs: number | null;
  }>;
}

export interface CycleTimeStats {
  buckets: Array<{ label: string; count: number }>;
  p50Ms: number | null;
  p75Ms: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  dailyAvg: Array<{ date: string; avgCycleTimeMs: number; taskCount: number }>;
}

export interface VelocityTrendPoint {
  date: string;
  created: number;
  completed: number;
  failed: number;
}

export interface CostTimeseriesPoint {
  timestamp: string;
  cost: string;
  inputTokens: number;
  outputTokens: number;
}

export interface DelegationEvent {
  id: number;
  type: string;
  taskId: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

/* ─── PRs ──────────────────────────────────────────────── */

export interface PRListItem {
  groupId: string;
  groupTitle: string;
  projectId: string;
  prUrl: string;
  taskCount: number;
  completedTasks: number;
  failedTasks: number;
  totalCost: string;
  createdAt: string;
}

export interface PRDetail extends PRListItem {
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
  }>;
}

export interface PRCheck {
  name: string;
  status: string;
  detail: string;
  url: string;
}

/* ─── Documents ────────────────────────────────────────── */

export interface FennecDocument {
  id: string;
  projectId: string;
  title: string;
  type: string;
  content: string;
  version: number;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersion {
  id: number;
  documentId: string;
  version: number;
  content: string;
  createdAt: string;
}
