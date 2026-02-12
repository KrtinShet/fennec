// ─── In-Memory Mutable Store ────────────────────────────────────────────────
// Wraps the static mock data in mutable arrays so hooks can create/update
// entities during a session. Uses a simple event-emitter so React hooks
// can subscribe to changes and re-render.

import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type { Message, MessageAttachment, SprintPlan } from "@/types/chat";
import {
  type ExtendedThread,
  type ExtendedProject,
  type ThreadType,
  MOCK_THREADS,
  MOCK_MESSAGES,
  MOCK_TASKS,
  MOCK_SPRINTS,
  MOCK_PROJECTS,
} from "@/api/mock/data";

// ─── Store Event Emitter ────────────────────────────────────────────────────

type StoreEvent = "threads" | "messages" | "tasks" | "sprints" | "projects";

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

let threads: ExtendedThread[] = [...MOCK_THREADS];
let messages: Message[] = [...MOCK_MESSAGES];
let tasks: (Task & { workspace_id: string })[] = [...MOCK_TASKS];
let sprints: SprintWithTasks[] = [...MOCK_SPRINTS];
let projects: ExtendedProject[] = [...MOCK_PROJECTS];

// ─── ID Generator ───────────────────────────────────────────────────────────

let idCounter = 1000;
function nextId(prefix: string): string {
  return `${prefix}_${(++idCounter).toString(36)}`;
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
    type,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    lastMessagePreview: "",
  };
  addThread(thread);
  return id;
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
}): string {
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
  return id;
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
  repoUrl: string;
  language: string;
  workspaceId: string;
}): string {
  const id = nextId("proj");
  const now = new Date().toISOString();
  const project: ExtendedProject = {
    id,
    workspace_id: data.workspaceId,
    name: data.name,
    path: `/repos/${data.name}`,
    repositories: [
      {
        id: nextId("repo"),
        url: data.repoUrl,
        branch: "main",
        label: data.name,
        path: `/repos/${data.name}`,
      },
    ],
    description: "",
    languages: [data.language],
    last_commit_message: "Initial commit",
    last_commit_at: now,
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
  return id;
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
  const sprintId = createSprint({
    name: plan.sprintName,
    goal: plan.goal,
    workspaceId,
    projectId,
    taskIds,
    startDate: plan.startDate,
    endDate: plan.endDate,
  });

  return sprintId;
}
