// ─── In-Memory Mutable Store ────────────────────────────────────────────────
// Wraps the static mock data in mutable arrays so hooks can create/update
// entities during a session. Uses a simple event-emitter so React hooks
// can subscribe to changes and re-render.

import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type { Message, MessageAttachment, SprintPlan } from "@/types/chat";
import type { Flow, FlowRun, FlowTemplate } from "@/types/flow";
import type { ActivityEvent, ActivityType } from "@/types/activity";
import type { CostSummary } from "@/types/cost";
import {
  type ExtendedThread,
  type ExtendedProject,
  type ExtendedRepository,
  type ExtendedWorkspace,
  type ThreadType,
  MOCK_THREADS,
  MOCK_MESSAGES,
  MOCK_TASKS,
  MOCK_SPRINTS,
  MOCK_PROJECTS,
  MOCK_REPOSITORIES,
  MOCK_WORKSPACES,
  MOCK_FLOWS,
  MOCK_FLOW_RUNS,
  MOCK_FLOW_TEMPLATES,
  MOCK_ACTIVITY,
  MOCK_COSTS,
  type WorkspaceCostData,
  type AgentRun,
  MOCK_AGENT_RUNS,
} from "@/api/mock/data";

// ─── Store Event Emitter ────────────────────────────────────────────────────

type StoreEvent =
  | "threads"
  | "messages"
  | "tasks"
  | "sprints"
  | "projects"
  | "workspaces"
  | "flows"
  | "repositories"
  | "activity"
  | "costs";

type StoreListener = () => void;

class StoreEmitter {
  private listeners = new Map<StoreEvent, Set<StoreListener>>();

  on(event: StoreEvent, listener: StoreListener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
    return () => this.off(event, listener);
  }

  off(event: StoreEvent, listener: StoreListener): void {
    this.listeners.get(event)?.delete(listener);
  }

  emit(event: StoreEvent): void {
    this.listeners.get(event)?.forEach((cb) => cb());
  }
}

export const storeEmitter = new StoreEmitter();

// ─── Mutable Data Arrays ────────────────────────────────────────────────────

let workspaces: ExtendedWorkspace[] = [...MOCK_WORKSPACES];
let threads: ExtendedThread[] = [...MOCK_THREADS];
let messages: Message[] = [...MOCK_MESSAGES];
let tasks: (Task & { workspace_id: string })[] = [...MOCK_TASKS];
let sprints: SprintWithTasks[] = [...MOCK_SPRINTS];
let projects: ExtendedProject[] = [...MOCK_PROJECTS];
let repositories: ExtendedRepository[] = [...MOCK_REPOSITORIES];
let flows: Flow[] = [...MOCK_FLOWS];
let flowRuns: FlowRun[] = [...MOCK_FLOW_RUNS];
const flowTemplates: FlowTemplate[] = [...MOCK_FLOW_TEMPLATES];
let activityEvents: ActivityEvent[] = [...MOCK_ACTIVITY];

// ─── ID Generator ───────────────────────────────────────────────────────────

let idCounter = 1000;
function nextId(prefix: string): string {
  return `${prefix}_${(++idCounter).toString(36)}`;
}

// ─── Workspace Operations ───────────────────────────────────────────────

export function getWorkspaces(): ExtendedWorkspace[] {
  return workspaces;
}

export function getWorkspaceById(id: string): ExtendedWorkspace | undefined {
  return workspaces.find((w) => w.id === id);
}

export function createWorkspace(data: {
  name: string;
  description: string;
  accent?: string;
  type?: ExtendedWorkspace["type"];
}): string {
  const id = nextId("ws");
  const workspace: ExtendedWorkspace = {
    id,
    name: data.name,
    description: data.description,
    accent: data.accent ?? "#FF6B2B",
    type: data.type ?? "product",
  };
  workspaces = [...workspaces, workspace];
  storeEmitter.emit("workspaces");
  return id;
}

export function updateWorkspace(
  id: string,
  updates: Partial<
    Pick<ExtendedWorkspace, "name" | "description" | "accent" | "type">
  >,
): void {
  workspaces = workspaces.map((w) => (w.id === id ? { ...w, ...updates } : w));
  storeEmitter.emit("workspaces");
}

export function deleteWorkspace(id: string): void {
  // Cascade: remove child entities
  const threadIds = threads
    .filter((t) => t.workspaceId === id)
    .map((t) => t.id);
  const flowIds = flows.filter((f) => f.workspace_id === id).map((f) => f.id);

  messages = messages.filter((m) => !threadIds.includes(m.threadId));
  flowRuns = flowRuns.filter((r) => !flowIds.includes(r.flow_id));
  threads = threads.filter((t) => t.workspaceId !== id);
  tasks = tasks.filter((t) => t.workspace_id !== id);
  sprints = sprints.filter((s) => s.workspace_id !== id);
  flows = flows.filter((f) => f.workspace_id !== id);
  projects = projects.filter((p) => p.workspace_id !== id);
  repositories = repositories.filter((r) => r.workspace_id !== id);
  activityEvents = activityEvents.filter((e) => e.workspace_id !== id);
  workspaces = workspaces.filter((w) => w.id !== id);

  storeEmitter.emit("workspaces");
  storeEmitter.emit("projects");
  storeEmitter.emit("repositories");
  storeEmitter.emit("threads");
  storeEmitter.emit("messages");
  storeEmitter.emit("tasks");
  storeEmitter.emit("sprints");
  storeEmitter.emit("flows");
  storeEmitter.emit("activity");
}

// ─── Thread Operations ──────────────────────────────────────────────────────

export function getThreads(): ExtendedThread[] {
  return threads;
}

export function getThreadsByWorkspace(workspaceId: string): ExtendedThread[] {
  return threads.filter((t) => t.workspaceId === workspaceId);
}

export function getThreadsByProject(projectId: string): ExtendedThread[] {
  return threads.filter((t) => t.projectId === projectId);
}

export function getThreadById(threadId: string): ExtendedThread | undefined {
  return threads.find((t) => t.id === threadId);
}

export function addThread(thread: ExtendedThread): void {
  threads = [thread, ...threads];
  storeEmitter.emit("threads");
}

export function createThread(
  title: string,
  type: ThreadType,
  workspaceId: string,
  projectId: string,
): string {
  const now = new Date().toISOString();
  const id = nextId("thr");
  const thread: ExtendedThread = {
    id,
    workspaceId,
    projectId,
    title,
    status: "active",
    type,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    lastMessagePreview: "",
  };
  addThread(thread);
  return id;
}

export function updateThread(
  threadId: string,
  updates: Partial<Pick<ExtendedThread, "title" | "type">>,
): void {
  threads = threads.map((t) =>
    t.id === threadId
      ? { ...t, ...updates, updatedAt: new Date().toISOString() }
      : t,
  );
  storeEmitter.emit("threads");
}

export function deleteThread(threadId: string): void {
  threads = threads.filter((t) => t.id !== threadId);
  messages = messages.filter((m) => m.threadId !== threadId);
  storeEmitter.emit("threads");
  storeEmitter.emit("messages");
}

export function archiveThread(threadId: string): void {
  threads = threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          status: "archived" as const,
          updatedAt: new Date().toISOString(),
        }
      : t,
  );
  storeEmitter.emit("threads");
}

// ─── Message Operations ─────────────────────────────────────────────────────

export function getMessagesByThread(threadId: string): Message[] {
  return messages.filter((m) => m.threadId === threadId);
}

export function addMessage(message: Message): void {
  messages = [...messages, message];

  // Update the parent thread's metadata
  const thread = threads.find((t) => t.id === message.threadId);
  if (thread) {
    thread.messageCount += 1;
    thread.lastMessagePreview = message.content.slice(0, 80);
    thread.updatedAt = message.createdAt;
    threads = [...threads];
    storeEmitter.emit("threads");
  }

  storeEmitter.emit("messages");
}

export function createUserMessage(
  threadId: string,
  content: string,
  attachments?: MessageAttachment[],
): string {
  const id = nextId("msg");
  const message: Message = {
    id,
    threadId,
    role: "user",
    content,
    createdAt: new Date().toISOString(),
    ...(attachments && attachments.length > 0 ? { attachments } : {}),
  };
  addMessage(message);
  return id;
}

export function createAssistantMessage(
  threadId: string,
  content: string,
  messageType?: Message["messageType"],
): string {
  const id = nextId("msg");
  const message: Message = {
    id,
    threadId,
    role: "assistant",
    content,
    createdAt: new Date().toISOString(),
    messageType,
  };
  addMessage(message);
  return id;
}

// ─── Task Operations ────────────────────────────────────────────────────────

export function getTasksByWorkspace(
  workspaceId: string,
): (Task & { workspace_id: string })[] {
  return tasks.filter((t) => t.workspace_id === workspaceId);
}

export function getTasksByProject(
  projectId: string,
): (Task & { workspace_id: string })[] {
  return tasks.filter((t) => t.project_id === projectId);
}

export function addTask(task: Task & { workspace_id: string }): void {
  tasks = [...tasks, task];
  storeEmitter.emit("tasks");
}

export function updateTask(
  taskId: string,
  updates: Partial<
    Pick<
      Task,
      | "status"
      | "title"
      | "description"
      | "priority"
      | "tags"
      | "cost_usd"
      | "error_message"
      | "completed_at"
    >
  >,
): void {
  tasks = tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t));
  storeEmitter.emit("tasks");
}

export function createTask(data: {
  title: string;
  description: string;
  priority: Task["priority"];
  projectId: string;
  workspaceId: string;
  model?: string;
  agentHarness?: string;
  tags?: string[];
}): string {
  const id = nextId("tsk");
  const priorityMap = { critical: 1, high: 3, medium: 5, low: 7 };
  const task: Task & { workspace_id: string } = {
    id,
    workspace_id: data.workspaceId,
    project_id: data.projectId,
    title: data.title,
    description: data.description,
    status: "pending",
    priority: data.priority,
    priority_raw: priorityMap[data.priority],
    tags: data.tags ?? [],
    deps: [],
    criteria: [],
    execution_target: data.agentHarness ?? "claude_code",
    source: "manual",
    cost_usd: undefined,
    created_at: new Date().toISOString(),
    completed_at: null,
  };
  addTask(task);
  return id;
}

export function getTaskById(
  taskId: string,
): (Task & { workspace_id: string }) | undefined {
  return tasks.find((t) => t.id === taskId);
}

export function deleteTask(taskId: string): void {
  tasks = tasks.filter((t) => t.id !== taskId);
  storeEmitter.emit("tasks");
}

export function assignTask(taskId: string, userId: string): void {
  tasks = tasks.map((t) =>
    t.id === taskId ? { ...t, assigned_to: userId } : t,
  );
  storeEmitter.emit("tasks");
}

export function retryTask(taskId: string): void {
  tasks = tasks.map((t) =>
    t.id === taskId
      ? { ...t, status: "pending" as const, error_message: undefined }
      : t,
  );
  storeEmitter.emit("tasks");
}

// ─── Sprint Operations ──────────────────────────────────────────────────────

export function getSprintsByWorkspace(workspaceId: string): SprintWithTasks[] {
  return sprints.filter((s) => s.workspace_id === workspaceId);
}

export function getSprintsByProject(projectId: string): SprintWithTasks[] {
  return sprints.filter((s) => s.project_id === projectId);
}

export function addSprint(sprint: SprintWithTasks): void {
  sprints = [...sprints, sprint];
  storeEmitter.emit("sprints");
}

export function createSprint(data: {
  name: string;
  goal: string;
  workspaceId: string;
  projectId: string;
  taskIds: string[];
  startDate: string;
  endDate: string;
}): SprintWithTasks {
  const id = nextId("spr");
  const now = new Date().toISOString();
  const sprintTasks = data.taskIds
    .map((tid) => tasks.find((t) => t.id === tid))
    .filter(Boolean)
    .map((t) => ({
      id: t!.id,
      title: t!.title,
      status: t!.status,
      priority: t!.priority,
    }));

  const sprint: SprintWithTasks = {
    id,
    workspace_id: data.workspaceId,
    project_id: data.projectId,
    name: data.name,
    goal: data.goal,
    status: "planning",
    start_date: data.startDate,
    end_date: data.endDate,
    created_at: now,
    updated_at: now,
    task_count: sprintTasks.length,
    tasks: sprintTasks,
  };
  addSprint(sprint);
  return sprint;
}

export function getSprintById(id: string): SprintWithTasks | undefined {
  return sprints.find((s) => s.id === id);
}

export function updateSprint(
  id: string,
  updates: Partial<
    Pick<
      SprintWithTasks,
      "name" | "goal" | "status" | "start_date" | "end_date"
    >
  >,
): void {
  sprints = sprints.map((s) =>
    s.id === id
      ? { ...s, ...updates, updated_at: new Date().toISOString() }
      : s,
  );
  storeEmitter.emit("sprints");
}

export function deleteSprint(id: string): void {
  sprints = sprints.filter((s) => s.id !== id);
  storeEmitter.emit("sprints");
}

export function startSprint(id: string): void {
  sprints = sprints.map((s) =>
    s.id === id
      ? {
          ...s,
          status: "active" as const,
          start_date: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      : s,
  );
  storeEmitter.emit("sprints");
}

export function completeSprint(id: string): void {
  sprints = sprints.map((s) =>
    s.id === id
      ? {
          ...s,
          status: "completed" as const,
          end_date: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      : s,
  );
  storeEmitter.emit("sprints");
}

// ─── Project Operations ─────────────────────────────────────────────────────

export function getProjectsByWorkspace(workspaceId: string): ExtendedProject[] {
  return projects.filter((p) => p.workspace_id === workspaceId);
}

export function addProject(project: ExtendedProject): void {
  projects = [...projects, project];
  storeEmitter.emit("projects");
}

export function createProject(data: {
  name: string;
  workspaceId: string;
}): ExtendedProject {
  const id = nextId("proj");
  const project: ExtendedProject = {
    id,
    workspace_id: data.workspaceId,
    name: data.name,
    path: `/repos/${data.name}`,
    description: "",
    languages: [],
    priority: 5,
    active: true,
    executor: "claude_code",
    model: "claude-sonnet-4-5-20250929",
    task_count: 0,
    running_tasks: 0,
    status: "idle",
    cost_usd: 0,
  };
  addProject(project);
  return project;
}

export function getProjectById(id: string): ExtendedProject | undefined {
  return projects.find((p) => p.id === id);
}

export function updateProject(
  id: string,
  updates: Partial<
    Pick<
      ExtendedProject,
      "name" | "description" | "languages" | "status" | "active" | "model"
    >
  >,
): void {
  projects = projects.map((p) => (p.id === id ? { ...p, ...updates } : p));
  storeEmitter.emit("projects");
}

export function deleteProject(id: string): void {
  const threadIds = threads.filter((t) => t.projectId === id).map((t) => t.id);
  const flowIds = flows.filter((f) => f.project_id === id).map((f) => f.id);

  messages = messages.filter((m) => !threadIds.includes(m.threadId));
  flowRuns = flowRuns.filter((r) => !flowIds.includes(r.flow_id));
  threads = threads.filter((t) => t.projectId !== id);
  tasks = tasks.filter((t) => t.project_id !== id);
  sprints = sprints.filter((s) => s.project_id !== id);
  flows = flows.filter((f) => f.project_id !== id);
  repositories = repositories.filter((r) => r.project_id !== id);
  activityEvents = activityEvents.filter((e) => e.project_id !== id);
  projects = projects.filter((p) => p.id !== id);

  storeEmitter.emit("projects");
  storeEmitter.emit("repositories");
  storeEmitter.emit("threads");
  storeEmitter.emit("messages");
  storeEmitter.emit("tasks");
  storeEmitter.emit("sprints");
  storeEmitter.emit("flows");
  storeEmitter.emit("activity");
}

// ─── Repository Operations ─────────────────────────────────────────────────

export function getRepositoriesByWorkspace(
  workspaceId: string,
): ExtendedRepository[] {
  return repositories.filter((r) => r.workspace_id === workspaceId);
}

export function getRepositoriesByProject(
  projectId: string,
): ExtendedRepository[] {
  return repositories.filter((r) => r.project_id === projectId);
}

export function getRepositoryById(id: string): ExtendedRepository | undefined {
  return repositories.find((r) => r.id === id);
}

export function createRepository(data: {
  projectId: string;
  url: string;
  name: string;
  defaultBranch?: string;
  label?: string;
  languages?: string[];
}): ExtendedRepository {
  const proj = projects.find((p) => p.id === data.projectId);
  const repo: ExtendedRepository = {
    id: nextId("repo"),
    project_id: data.projectId,
    project_name: proj?.name ?? "",
    workspace_id: proj?.workspace_id ?? "",
    url: data.url,
    owner: null,
    name: data.name,
    default_branch: data.defaultBranch ?? "main",
    label: data.label ?? data.name,
    languages: data.languages ?? [],
    last_commit: null,
    last_commit_at: null,
    status: "active",
  };
  repositories = [...repositories, repo];
  storeEmitter.emit("repositories");
  return repo;
}

export function updateRepository(
  id: string,
  updates: Partial<
    Pick<
      ExtendedRepository,
      "url" | "name" | "default_branch" | "label" | "languages" | "status"
    >
  >,
): void {
  repositories = repositories.map((r) =>
    r.id === id ? { ...r, ...updates } : r,
  );
  storeEmitter.emit("repositories");
}

export function deleteRepository(id: string): void {
  repositories = repositories.filter((r) => r.id !== id);
  storeEmitter.emit("repositories");
}

// ─── Sprint Plan Operations ────────────────────────────────────────────────

export function createSprintFromPlan(
  plan: SprintPlan,
  projectId: string,
  workspaceId: string,
): string {
  const priorityMap: Record<string, "low" | "medium" | "high" | "critical"> = {
    low: "low",
    medium: "medium",
    high: "high",
    critical: "critical",
  };

  // Create tasks from all milestones
  const taskIds: string[] = [];
  for (const milestone of plan.milestones) {
    for (const t of milestone.tasks) {
      const taskId = createTask({
        title: t.title,
        description: t.description,
        priority: priorityMap[t.priority] || "medium",
        projectId,
        workspaceId,
        tags: t.tags,
      });
      taskIds.push(taskId);
    }
  }

  // Create the sprint
  const sprint = createSprint({
    name: plan.sprintName,
    goal: plan.goal,
    workspaceId,
    projectId,
    taskIds,
    startDate: plan.startDate,
    endDate: plan.endDate,
  });

  return sprint.id;
}

// ─── Flow Operations ───────────────────────────────────────────────────────

export function getFlowsByProject(projectId: string): Flow[] {
  return flows.filter((f) => f.project_id === projectId);
}

export function getFlowById(id: string): Flow | undefined {
  return flows.find((f) => f.id === id);
}

export function createFlow(data: {
  name: string;
  description: string;
  projectId: string;
  workspaceId: string;
  templateId?: string;
  trigger?: Flow["trigger"];
  steps?: Flow["steps"];
}): string {
  const id = nextId("flow");
  const now = new Date().toISOString();
  const template = data.templateId
    ? flowTemplates.find((t) => t.id === data.templateId)
    : undefined;

  const newFlow: Flow = {
    id,
    workspace_id: data.workspaceId,
    project_id: data.projectId,
    name: data.name,
    description: data.description,
    status: "draft",
    trigger: data.trigger ?? template?.trigger ?? { type: "manual" },
    steps: data.steps ?? template?.steps ?? [],
    approval_gate_enabled: template?.approval_gate_enabled ?? false,
    template_id: data.templateId ?? "",
    created_at: now,
    updated_at: now,
    total_runs: 0,
    last_run_at: null,
  };
  flows = [newFlow, ...flows];
  storeEmitter.emit("flows");
  return id;
}

export function updateFlow(
  id: string,
  updates: Partial<
    Pick<
      Flow,
      | "name"
      | "description"
      | "status"
      | "trigger"
      | "steps"
      | "approval_gate_enabled"
    >
  >,
): void {
  flows = flows.map((f) =>
    f.id === id
      ? { ...f, ...updates, updated_at: new Date().toISOString() }
      : f,
  );
  storeEmitter.emit("flows");
}

export function deleteFlow(id: string): void {
  flows = flows.filter((f) => f.id !== id);
  flowRuns = flowRuns.filter((r) => r.flow_id !== id);
  storeEmitter.emit("flows");
}

export function triggerFlowRun(
  flowId: string,
  _input?: Record<string, unknown>,
): string {
  const id = nextId("run");
  const now = new Date().toISOString();

  const run: FlowRun = {
    id,
    flow_id: flowId,
    status: "running",
    trigger_context: { type: "manual", triggered_by: "current_user" },
    step_results: [],
    started_at: now,
    completed_at: null,
    duration_ms: null,
  };
  flowRuns = [run, ...flowRuns];

  flows = flows.map((f) =>
    f.id === flowId
      ? { ...f, total_runs: f.total_runs + 1, last_run_at: now }
      : f,
  );

  storeEmitter.emit("flows");
  return id;
}

export function getFlowRunsByFlowId(flowId: string): FlowRun[] {
  return flowRuns.filter((r) => r.flow_id === flowId);
}

export function getFlowApprovals(projectId: string): FlowRun[] {
  const projectFlowIds = new Set(
    flows.filter((f) => f.project_id === projectId).map((f) => f.id),
  );
  return flowRuns.filter(
    (r) => r.status === "pending_approval" && projectFlowIds.has(r.flow_id),
  );
}

export function approveFlowRun(runId: string): void {
  flowRuns = flowRuns.map((r) =>
    r.id === runId
      ? {
          ...r,
          status: "approved" as const,
          approval: r.approval
            ? {
                ...r.approval,
                decision: "approved" as const,
                decided_at: new Date().toISOString(),
                decided_by: "current_user",
              }
            : undefined,
          completed_at: new Date().toISOString(),
        }
      : r,
  );
  storeEmitter.emit("flows");
}

export function rejectFlowRun(runId: string, _comment?: string): void {
  flowRuns = flowRuns.map((r) =>
    r.id === runId
      ? {
          ...r,
          status: "rejected" as const,
          approval: r.approval
            ? {
                ...r.approval,
                decision: "rejected" as const,
                decided_at: new Date().toISOString(),
                decided_by: "current_user",
              }
            : undefined,
          completed_at: new Date().toISOString(),
        }
      : r,
  );
  storeEmitter.emit("flows");
}

export function getFlowTemplatesFromStore(): FlowTemplate[] {
  return flowTemplates;
}

// ─── Activity Operations ────────────────────────────────────────────────

export function getActivityByProject(projectId: string): ActivityEvent[] {
  return activityEvents
    .filter((e) => e.project_id === projectId)
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
}

export function getActivityByWorkspace(workspaceId: string): ActivityEvent[] {
  return activityEvents
    .filter((e) => e.workspace_id === workspaceId)
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
}

export function addActivityEvent(event: Omit<ActivityEvent, "id">): string {
  const id = nextId("evt");
  const full: ActivityEvent = { id, ...event };
  activityEvents = [full, ...activityEvents];
  storeEmitter.emit("activity");
  return id;
}

export function logActivity(
  type: ActivityType,
  description: string,
  projectId: string,
  workspaceId: string,
  data?: Record<string, unknown>,
): string {
  return addActivityEvent({
    type,
    actor: "system",
    timestamp: new Date().toISOString(),
    description,
    workspace_id: workspaceId,
    project_id: projectId,
    data,
  });
}

// ─── Cost Aggregation Operations ────────────────────────────────────────

export function getCostsByProject(projectId: string): WorkspaceCostData | null {
  // First check static mock costs
  const staticCosts = MOCK_COSTS[projectId];
  if (staticCosts) return staticCosts;

  // Aggregate from tasks
  const projectTasks = tasks.filter(
    (t) => t.project_id === projectId && t.cost_usd != null,
  );
  if (projectTasks.length === 0) return null;

  const totalUsd = projectTasks.reduce((sum, t) => sum + (t.cost_usd ?? 0), 0);
  const summary: CostSummary = {
    total_usd: Math.round(totalUsd * 100) / 100,
    worker_usd: Math.round(totalUsd * 0.7 * 100) / 100,
    brain_usd: Math.round(totalUsd * 0.3 * 100) / 100,
    task_count: projectTasks.length,
  };

  return {
    summary,
    budgetLimit: 100,
    timeSeries: [],
    taskCosts: projectTasks.map((t) => ({
      taskId: t.id,
      taskTitle: t.title,
      cost_usd: t.cost_usd ?? 0,
      model: t.execution_target ?? "claude_code",
    })),
  };
}

// ─── Dashboard Aggregation Operations ───────────────────────────────────

export function getRunningTasksByProject(
  projectId: string,
): (Task & { workspace_id: string })[] {
  return tasks.filter(
    (t) => t.project_id === projectId && t.status === "running",
  );
}

export function getAgentRunForTask(taskId: string): AgentRun | undefined {
  return MOCK_AGENT_RUNS.find((r) => r.taskId === taskId);
}
