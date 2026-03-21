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
type MissionStatus = "planning" | "approved" | "executing" | "paused" | "validating" | "completed" | "failed";
type MilestoneStatus = "pending" | "executing" | "validating" | "passed" | "failed";
type SkillScope = "workflow" | "expertise" | "hybrid";
interface MissionProgress { totalTasks: number; completedTasks: number; failedTasks: number; currentMilestone: number; originalTasks: number; followUpTasks: number; }
interface Mission { id: string; projectId: string; title: string; intent: string; strategy: string; status: MissionStatus; groupId?: string; config?: { maxConcurrency?: number; milestoneInterval?: number; budgetLimit?: number }; progress: MissionProgress; startedAt?: string; completedAt?: string; createdAt: string; updatedAt: string; [k: string]: unknown; }
interface MissionMilestone { id: string; missionId: string; index: number; title: string; status: MilestoneStatus; taskIds: string[]; validationResult?: { passed: boolean; buildOutput?: string; testOutput?: string; errors?: string[]; warnings?: string[] }; startedAt?: string; completedAt?: string; createdAt: string; }
interface MissionEvent { id: string; missionId: string; type: string; payload: Record<string, unknown>; createdAt: string; }
interface Skill { id: string; projectId?: string; name: string; description?: string; tags?: string[]; content: string; scope: SkillScope; autoInvocable: boolean; userInvocable: boolean; version?: string; source?: string; effectiveness?: number; createdAt: string; updatedAt: string; [k: string]: unknown; }
interface ExecutionResult { taskId: string; status: string; sessionId?: string; startedAt?: string; streamUrl?: string; }

// ── Roles ─────────────────────────────────────────────
type AgentRole = "orchestrator" | "worker" | "validator" | "researcher";
interface RoleDefinition { name: AgentRole; agentPlugin: string; model?: string; runtimePlugin?: string; extraArgs?: string[]; }
interface TaskClassification { role: AgentRole; confidence: number; reasoning: string; }
interface RoleSequence { steps: Array<{ role: AgentRole; purpose: string }>; strategy: string; }

// ── Budgets ───────────────────────────────────────────
interface BudgetConfig { ceilingDollars: number; enforcement: string; alertThresholds?: number[]; }
interface BudgetStatus { budgetLimit: number; currentSpend: number; percentUsed: number; warning: boolean; exceeded: boolean; remaining: number; }
interface BudgetEntry { id: string; sessionId?: string; taskId?: string; cost: number; tokens: number; model?: string; role?: string; timestamp: string; }

// ── Execution Sessions ────────────────────────────────
type SessionStatus = "running" | "completed" | "failed" | "cancelled" | "paused";
interface SessionState { sessionId: string; taskId: string; role: AgentRole; status: SessionStatus; agentPlugin: string; model?: string; startedAt: string; completedAt?: string; pid?: number; [k: string]: unknown; }

// ── Attention ─────────────────────────────────────────
type AttentionState = "needs_input" | "error" | "stalled" | "budget_warning" | "completed";
interface AttentionEntry { sessionId: string; taskId?: string; state: AttentionState; reason: string; timestamp: string; [k: string]: unknown; }

// ── Timeline ──────────────────────────────────────────
interface TimelineEvent { id: string; sessionId: string; type: string; toolName?: string; toolUseId?: string; status?: string; durationMs?: number; timestamp: string; payload?: Record<string, unknown>; }
interface TimelineStats { totalTools: number; avgDuration: number; errorRate: number; }

// ── Context ───────────────────────────────────────────
interface CompiledContext { systemPrompt: string; knowledgeEntries: unknown[]; fileScope?: string[]; tokenCount?: number; }
interface AgentMemory { id: string; projectId: string; content: string; source: string; relevance?: number; createdAt: string; }

// ── Orchestration ─────────────────────────────────────
interface OrchestrationStatus { taskId: string; status: string; sessionIds: string[]; currentRole?: AgentRole; startedAt?: string; completedAt?: string; error?: string; }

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
    decompose(id: string, data: { intent: string; strategy?: "parallel" | "sequential" | "auto"; proposalId?: string }): Promise<{ planId: string; status: string }>;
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
    /** Trigger task execution via agent pipeline. Returns immediately (202). */
    execute(id: string): Promise<ExecutionResult>;
    /** Cancel a running task execution */
    cancelExecution(id: string): Promise<{ ok: boolean }>;
    /** Get current execution status */
    getExecutionStatus(id: string): Promise<ExecutionResult>;
    /** Create a dependency: taskId depends on dependsOnTaskId */
    createDependency(id: string, dependsOnTaskId: string): Promise<{ id: number; taskId: string; dependsOnTaskId: string }>;
    /** Remove a dependency by its ID */
    removeDependency(taskId: string, depId: number): Promise<{ deleted: boolean }>;
  };
  ideas: {
    list(filter?: { projectId?: string; status?: IdeaStatus }): Promise<Idea[]>;
    get(id: string): Promise<Idea>;
    create(data: { projectId: string; title: string; content?: string }): Promise<Idea>;
    update(id: string, data: { title?: string; content?: string; status?: IdeaStatus }): Promise<Idea>;
    delete(id: string): Promise<{ ok: boolean }>;
    startElaboration(ideaId: string, data: { depth: Depth; questions: Question[] }): Promise<unknown>;
    answerElaboration(ideaId: string, roundId: string, answers: Answer[]): Promise<unknown>;
    /** AI-powered elaboration — generates questions and answers automatically */
    elaborateAI(ideaId: string): Promise<{ round: unknown; summary: string }>;
    /** Synthesize elaboration answers into a proposal */
    synthesize(ideaId: string): Promise<{ proposal: Proposal }>;
    /** Get all elaboration rounds for an idea */
    getElaboration(ideaId: string): Promise<unknown>;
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
    get(id: string): Promise<TaskGroup>;
    create(data: { projectId: string; title: string; description?: string }): Promise<TaskGroup>;
    update(id: string, data: { title?: string; description?: string; status?: GroupStatus }): Promise<TaskGroup>;
    addTask(groupId: string, taskId: string): Promise<TaskGroup>;
    removeTask(groupId: string, taskId: string): Promise<{ deleted: boolean }>;
    /** Execute all tasks in a group sequentially. Returns immediately (202). */
    execute(id: string): Promise<{ groupId: string; status: string; statusUrl: string }>;
    delete(id: string): Promise<{ deleted: boolean }>;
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
  missions: {
    list(filter?: { projectId?: string; status?: MissionStatus }): Promise<Mission[]>;
    /** Get mission with milestones and events */
    get(id: string): Promise<{ mission: Mission; milestones: MissionMilestone[]; events: MissionEvent[] }>;
    /** Start mission execution */
    start(id: string): Promise<Mission>;
    /** Pause a running mission */
    pause(id: string): Promise<Mission>;
    /** Resume a paused mission */
    resume(id: string): Promise<Mission>;
    /** Cancel a mission */
    cancel(id: string): Promise<Mission>;
    listMilestones(missionId: string): Promise<MissionMilestone[]>;
    listEvents(missionId: string, limit?: number): Promise<MissionEvent[]>;
  };
  skills: {
    list(filter?: { projectId?: string; tags?: string; scope?: SkillScope }): Promise<Skill[]>;
    get(id: string): Promise<Skill>;
    create(data: { projectId?: string; name: string; description?: string; tags?: string[]; content: string; scope?: SkillScope; autoInvocable?: boolean; userInvocable?: boolean }): Promise<Skill>;
    update(id: string, data: { name?: string; description?: string; tags?: string[]; content?: string; scope?: SkillScope; autoInvocable?: boolean; userInvocable?: boolean }): Promise<Skill>;
    delete(id: string): Promise<{ ok: boolean }>;
    /** Match skills relevant to a task description */
    match(description: string): Promise<Skill[]>;
    /** Sync skills from filesystem into DB */
    sync(projectId: string, projectPath: string): Promise<{ synced: number }>;
  };
  roles: {
    /** List all available role definitions */
    list(): Promise<RoleDefinition[]>;
    /** Get a specific role by name */
    get(name: AgentRole): Promise<RoleDefinition>;
    /** Classify a task to determine which agent role should handle it */
    classify(input: { title: string; description: string; fileScope?: string[]; tags?: string[] }): Promise<TaskClassification>;
    /** Route a task — returns classification + full role execution sequence */
    route(input: { title: string; description: string; fileScope?: string[]; tags?: string[] }): Promise<{ classification: TaskClassification; sequence: RoleSequence }>;
  };
  budgets: {
    /** Get budget status for a project */
    status(projectId: string): Promise<BudgetStatus>;
    /** Set budget configuration for a project */
    set(projectId: string, config: BudgetConfig): Promise<void>;
    /** Get cost entries for a project's budget */
    entries(projectId: string): Promise<BudgetEntry[]>;
    /** Remove budget for a project */
    remove(projectId: string): Promise<void>;
  };
  sessions: {
    /** List execution sessions with optional filters */
    list(filters?: { status?: SessionStatus; taskId?: string; role?: AgentRole }): Promise<SessionState[]>;
    /** Get a specific session by ID */
    get(sessionId: string): Promise<SessionState>;
    /** Get all currently active (running) sessions */
    active(): Promise<SessionState[]>;
    /** Get all sessions for a specific task */
    byTask(taskId: string): Promise<SessionState[]>;
  };
  attention: {
    /** List all attention items (sessions needing human attention) */
    list(): Promise<AttentionEntry[]>;
    /** Get only items that need user input */
    needsInput(): Promise<AttentionEntry[]>;
    /** Update attention state for a session */
    update(sessionId: string, state: { state: AttentionState; reason?: string }): Promise<void>;
    /** Dismiss an attention item */
    dismiss(sessionId: string): Promise<void>;
  };
  timeline: {
    /** Get timeline events for a session */
    get(sessionId: string, options?: { limit?: number; offset?: number }): Promise<TimelineEvent[]>;
    /** Get timeline events across a project */
    project(projectId: string, options?: { limit?: number; since?: string }): Promise<TimelineEvent[]>;
    /** Get aggregate stats for a session's timeline */
    stats(sessionId: string): Promise<TimelineStats>;
  };
  context: {
    /** Compile execution context for a task (system prompt, knowledge, file scope) */
    compile(input: { taskId: string; projectId: string; projectPath: string; title: string; description: string; fileScope?: string[] }): Promise<CompiledContext>;
    /** Get agent memories for a project */
    memories(projectId: string): Promise<AgentMemory[]>;
  };
  orchestrate: {
    /** Start orchestrated execution of a task (role routing + session management) */
    start(taskId: string): Promise<OrchestrationStatus>;
    /** Get orchestration status for a task */
    status(taskId: string): Promise<OrchestrationStatus>;
    /** Cancel orchestration for a task */
    cancel(taskId: string): Promise<void>;
    /** List all active orchestrations */
    active(): Promise<OrchestrationStatus[]>;
  };
  hooks: {
    /** Record pre-tool execution event (shell hook) */
    preTool(event: { sessionId: string; toolName: string; toolInput?: string }): Promise<void>;
    /** Record post-tool execution event (shell hook) */
    postTool(event: { sessionId: string; toolUseId: string; status: string; durationMs?: number }): Promise<void>;
    /** Signal that a session needs attention */
    attention(event: { sessionId: string; reason: string }): Promise<void>;
  };
};
`;
