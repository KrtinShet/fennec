// ── .autodev-context.json schema ──
// The universal format any coding agent consumes.

export interface TaskContext {
  id: string;
  title: string;
  description: string;
  type: 'feature' | 'bugfix' | 'refactor' | 'chore' | 'docs' | 'test';
  priority: 'critical' | 'high' | 'medium' | 'low';
  acceptanceCriteria: string[];
  feedbackSource: string;
  relatedTasks: string[];
}

export interface ArchitectureInfo {
  style: string;
  languages: string[];
  frameworks: string[];
  keyDirectories: Record<string, string>;
}

export interface Convention {
  name: string;
  description: string;
  examples: string[];
}

export interface Decision {
  id: string;
  title: string;
  summary: string;
  date: string;
}

export interface ProjectContext {
  name: string;
  description: string;
  repoPath: string;
  defaultBranch: string;
  architecture: ArchitectureInfo;
  conventions: Convention[];
  relevantDecisions: Decision[];
}

export interface RecentChange {
  commitHash: string;
  message: string;
  author: string;
  date: string;
  filesChanged: string[];
}

export interface PreviousSession {
  sessionId: string;
  date: string;
  summary: string;
  tasksCompleted: string[];
}

export interface RelatedKnowledge {
  topic: string;
  content: string;
  source: string;
}

export interface HistoryContext {
  recentChanges: RecentChange[];
  previousSessions: PreviousSession[];
  relatedKnowledge: RelatedKnowledge[];
}

export interface ActiveWorkContext {
  taskId: string;
  taskTitle: string;
  assignedTo: string;
  branch: string;
  status: 'in-progress' | 'review' | 'blocked';
  filesBeingModified: string[];
  conflictRisk: 'high' | 'medium' | 'low' | 'none';
}

export interface GuardrailContext {
  protectedPaths: string[];
  forbiddenPaths: string[];
  requiredChecks: string[];
  maxFilesChanged: number;
  agentInstructions: string[];
}

export interface CrossProjectContext {
  projectName: string;
  dependencyType: 'upstream' | 'downstream' | 'peer';
  affectedPaths: string[];
  impact: string;
  recommendation: string;
}

export interface BusinessContext {
  businessReason: string;
  customerFeedback: string;
  impactLevel: 'critical' | 'high' | 'medium' | 'low';
  deadline: string;
}

export interface AutoDevContext {
  version: '1.0';
  generatedAt: string;
  task: TaskContext;
  project: ProjectContext;
  history: HistoryContext;
  activeWork: ActiveWorkContext[];
  guardrails: GuardrailContext;
  crossProjectImpact: CrossProjectContext[];
  businessContext: BusinessContext;
}

export type AgentAdapter = 'claude-code' | 'codex' | 'generic';
