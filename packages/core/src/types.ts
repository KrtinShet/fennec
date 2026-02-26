// Plugin system types — single source of truth for all plugin interfaces
// Phase 1: One implementation per slot. Interfaces designed for extensibility.

export type PluginSlot =
  | "agent"
  | "runtime"
  | "workspace"
  | "scm"
  | "tracker"
  | "notifier"
  | "knowledge"
  | "visual";

export interface PluginManifest {
  name: string;
  slot: PluginSlot;
  version: string;
}

export interface PluginModule<T> {
  manifest: PluginManifest;
  create(config: unknown): T;
}

// --- Agent Plugin ---

export interface AgentPlugin {
  spawn(session: AgentSession): Promise<AgentHandle>;
  send(handle: AgentHandle, message: string): Promise<void>;
  getActivity(handle: AgentHandle): Promise<ActivityState>;
  kill(handle: AgentHandle): Promise<void>;
}

export interface AgentSession {
  sessionId: string;
  taskId: string;
  workspacePath: string;
  context: string;
  rules?: string;
}

export interface AgentHandle {
  sessionId: string;
  pid?: number;
}

export type ActivityState = "active" | "idle" | "stuck" | "exited";

// --- Runtime Plugin ---

export interface RuntimePlugin {
  createSession(config: RuntimeConfig): Promise<RuntimeSession>;
  attachSession(sessionId: string): Promise<RuntimeSession>;
  destroySession(sessionId: string): Promise<void>;
  listSessions(): Promise<RuntimeSession[]>;
}

export interface RuntimeConfig {
  sessionId: string;
  workingDirectory: string;
  env?: Record<string, string>;
}

export interface RuntimeSession {
  sessionId: string;
  status: "running" | "stopped" | "errored";
  pid?: number;
}

// --- Workspace Plugin ---

export interface WorkspacePlugin {
  create(config: WorkspaceConfig): Promise<WorkspaceHandle>;
  cleanup(handle: WorkspaceHandle): Promise<void>;
  getPath(handle: WorkspaceHandle): string;
}

export interface WorkspaceConfig {
  repoPath: string;
  taskId: string;
  baseBranch?: string;
}

export interface WorkspaceHandle {
  taskId: string;
  path: string;
  branch: string;
}

// --- SCM Plugin ---

export interface ScmPlugin {
  createBranch(repo: RepoRef, name: string): Promise<void>;
  createPR(repo: RepoRef, pr: PRConfig): Promise<PRHandle>;
  getPRStatus(pr: PRHandle): Promise<PRStatus>;
  getCIStatus(pr: PRHandle): Promise<CIStatus>;
  getCILogs(pr: PRHandle, jobId: string): Promise<string>;
  getReviewComments(pr: PRHandle): Promise<ReviewComment[]>;
}

export interface RepoRef {
  owner: string;
  repo: string;
  path: string;
}

export interface PRConfig {
  title: string;
  body: string;
  head: string;
  base: string;
}

export interface PRHandle {
  id: number;
  url: string;
  owner: string;
  repo: string;
}

export type PRStatus = "open" | "approved" | "changes_requested" | "merged" | "closed";

export interface CIStatus {
  state: "pending" | "passing" | "failing" | "unknown";
  jobs: CIJob[];
}

export interface CIJob {
  id: string;
  name: string;
  status: "queued" | "in_progress" | "completed";
  conclusion: "success" | "failure" | "cancelled" | "skipped" | null;
}

export interface ReviewComment {
  id: number;
  author: string;
  body: string;
  path?: string;
  line?: number;
  createdAt: string;
}

// --- Tracker Plugin ---

export interface TrackerPlugin {
  getIssue(issueId: string): Promise<TrackerIssue>;
  listIssues(filter?: TrackerFilter): Promise<TrackerIssue[]>;
  updateIssue(issueId: string, update: Partial<TrackerIssue>): Promise<void>;
}

export interface TrackerIssue {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  labels: string[];
}

export interface TrackerFilter {
  status?: string;
  priority?: string;
  label?: string;
}

// --- Notifier Plugin ---

export interface NotifierPlugin {
  notify(notification: Notification): Promise<void>;
}

export interface Notification {
  type: "info" | "warning" | "action" | "escalation";
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}

// --- Knowledge Plugin ---

export interface KnowledgePlugin {
  index(entry: KnowledgeEntry): Promise<void>;
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
  getContext(sessionId: string): Promise<ProjectContext>;
}

export interface KnowledgeEntry {
  id: string;
  type: "decision" | "conversation" | "code_change" | "task" | "diagram" | "document";
  content: string;
  metadata: Record<string, unknown>;
  projectId: string;
}

export interface SearchOptions {
  projectId?: string;
  type?: KnowledgeEntry["type"];
  limit?: number;
  threshold?: number;
}

export interface SearchResult {
  entry: KnowledgeEntry;
  score: number;
}

export interface ProjectContext {
  project: { id: string; name: string; description: string };
  recentDecisions: KnowledgeEntry[];
  relatedHistory: KnowledgeEntry[];
  activeAgents: { sessionId: string; taskId: string; status: ActivityState }[];
}

// --- Visual Plugin ---

export interface VisualPlugin {
  render(diagram: DiagramData): Promise<string>;
  validate(diagram: DiagramData): Promise<ValidationResult>;
}

export interface DiagramData {
  id: string;
  type: "mermaid" | "flow" | "architecture";
  content: string;
  metadata?: Record<string, unknown>;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
