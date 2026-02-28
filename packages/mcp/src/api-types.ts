/**
 * TypeScript type declarations embedded in the fennec_execute tool description.
 * The LLM sees these when deciding how to call the fennec proxy API.
 *
 * These are hand-authored for ergonomic LLM usage — they do NOT mirror
 * the raw HTTP API 1:1 but provide a higher-level typed interface.
 */
export const FENNEC_API_TYPES = `
// ── Types ──────────────────────────────────────────────
type Priority = "low" | "medium" | "high";
type TaskStatus = "open" | "assigned" | "in_progress" | "review" | "done" | "closed";
type IdeaStatus = "open" | "elaborating" | "proposal_created" | "completed" | "closed";
type GroupStatus = "open" | "executing" | "completed" | "failed";
type Depth = "minimal" | "standard" | "comprehensive";

interface Project { id: string; name: string; path: string; scanMeta?: unknown; [k: string]: unknown; }
interface ScanResult { techStack?: string[]; frameworks?: string[]; buildCommands?: string[]; testCommands?: string[]; [k: string]: unknown; }
interface Task { id: string; projectId: string; title: string; status: TaskStatus; priority: Priority; description?: string; acceptanceCriteria?: string; groupId?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string; [k: string]: unknown; }
interface Idea { id: string; projectId: string; title: string; status: IdeaStatus; content?: string; [k: string]: unknown; }
interface Question { text: string; category: string; options: { id: string; label: string }[]; }
interface Answer { questionId: string; selectedOption?: string; customText?: string; }
interface Proposal { id: string; projectId: string; title: string; status: string; description?: string; ideaId?: string; [k: string]: unknown; }
interface Decision { id: string; projectId: string; title: string; rationale?: string; context?: string; [k: string]: unknown; }
interface TaskGroup { id: string; projectId: string; title: string; status: GroupStatus; description?: string; [k: string]: unknown; }
interface Diagram { id: string; projectId: string; title: string; type: string; content: string; [k: string]: unknown; }
interface CostEvent { id: string; projectId?: string; taskId?: string; sessionId?: string; [k: string]: unknown; }
interface CostSummary { totalTokens: number; totalCost: number; [k: string]: unknown; }
interface CostBreakdown { taskId: string; tokens: number; cost: number; [k: string]: unknown; }
interface PlannedTask { id: string; title: string; description: string; priority: Priority; acceptanceCriteria: string; fileScope: string[]; dependsOn: string[]; parallelGroup: number; }
interface DecompositionPlan { projectId: string; intent: string; strategy: string; tasks: PlannedTask[]; rationale: string; estimatedComplexity: string; warnings: string[]; }
interface MaterializationResult { groupId: string; tasks: { id: string; title: string; localId: string }[]; dependenciesCreated: number; decisionId: string; }

// ── API ────────────────────────────────────────────────
declare const fennec: {
  projects: {
    list(): Promise<Project[]>;
    get(id: string): Promise<Project>;
    create(data: { name: string; path: string }): Promise<Project>;
    scan(id: string): Promise<ScanResult>;
    /** Register + scan in one step */
    onboard(data: { name: string; path: string }): Promise<{ project: Project; scanResult: ScanResult }>;
    /** Start async decomposition — returns planId immediately. Use getDecomposition() to poll or stream via SSE at GET /api/projects/:id/decompose/:planId/stream */
    decompose(id: string, data: { intent: string; strategy?: "parallel" | "sequential" | "auto" }): Promise<{ planId: string; status: string }>;
    /** Poll decomposition status. Returns status "running" or "completed" with plan */
    getDecomposition(id: string, planId: string): Promise<{ planId: string; status: string; plan?: DecompositionPlan }>;
    /** Approve decomposition plan — creates tasks, group, dependencies, and logs decision */
    approveDecomposition(id: string, planId: string): Promise<MaterializationResult>;
  };
  tasks: {
    list(filter?: { projectId?: string; status?: TaskStatus; priority?: Priority }): Promise<Task[]>;
    get(id: string): Promise<Task>;
    create(data: { projectId: string; title: string; description?: string; priority?: Priority; groupId?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }): Promise<Task>;
    update(id: string, data: { status?: TaskStatus; description?: string; priority?: Priority; acceptanceCriteria?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }): Promise<Task>;
    getDependencies(id: string): Promise<{ dependsOn: Task[]; dependedBy: Task[] }>;
  };
  ideas: {
    list(filter?: { projectId?: string; status?: IdeaStatus }): Promise<Idea[]>;
    get(id: string): Promise<Idea>;
    create(data: { projectId: string; title: string; content?: string }): Promise<Idea>;
    startElaboration(ideaId: string, data: { depth: Depth; questions: Question[] }): Promise<unknown>;
    answerElaboration(ideaId: string, roundId: string, answers: Answer[]): Promise<unknown>;
  };
  proposals: {
    create(data: { projectId: string; title: string; description?: string; ideaId?: string }): Promise<Proposal>;
    submit(id: string): Promise<Proposal>;
    approve(id: string, reviewNote?: string): Promise<Proposal>;
    reject(id: string, reviewNote: string): Promise<Proposal>;
  };
  knowledge: {
    search(query: string, options?: { projectId?: string; limit?: number }): Promise<unknown[]>;
  };
  decisions: {
    list(filter?: { projectId?: string }): Promise<Decision[]>;
    log(data: { projectId: string; title: string; rationale?: string; context?: string }): Promise<Decision>;
  };
  status: {
    report(data: { taskId: string; status: string; percentage?: number; currentStep?: string; blockers?: string[] }): Promise<unknown>;
  };
  activity: {
    list(filter?: { projectId?: string; type?: string; limit?: number }): Promise<unknown[]>;
  };
  workflows: {
    get(params: { workflowId?: string; taskId?: string }): Promise<unknown>;
  };
  taskGroups: {
    list(filter?: { projectId?: string; status?: GroupStatus }): Promise<TaskGroup[]>;
    create(data: { projectId: string; title: string; description?: string }): Promise<TaskGroup>;
    addTask(groupId: string, taskId: string): Promise<TaskGroup>;
  };
  diagrams: {
    list(projectId?: string): Promise<Diagram[]>;
    get(id: string): Promise<Diagram>;
    create(data: { projectId: string; title: string; type: string; content: string }): Promise<Diagram>;
    update(id: string, data: { title?: string; type?: string; content?: string }): Promise<Diagram>;
    delete(id: string): Promise<void>;
  };
  costs: {
    list(filter?: { projectId?: string }): Promise<CostEvent[]>;
    summary(filter?: { projectId?: string }): Promise<CostSummary>;
    breakdown(projectId?: string): Promise<CostBreakdown[]>;
  };
  plugins: {
    /** List all registered plugins grouped by slot */
    list(): Promise<Record<string, { name: string; version: string; isDefault: boolean }[]>>;
  };
};
`;
