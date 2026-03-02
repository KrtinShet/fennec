import type {
  AgentHandle,
  AgentMessage,
  AgentSession,
  AgentStatus,
  AgentWorkloadEntry,
  ApiKey,
  AuthUser,
  ChatMessage,
  ChatMessageRole,
  ChatThread,
  ChatThreadMode,
  ClassificationResult,
  ComplexityLevel,
  CostBreakdownItem,
  CostSummary,
  CostTimeseriesPoint,
  CycleTimeStats,
  DashboardMetrics,
  Decision,
  DecompositionPlan,
  DecompositionStrategy,
  DelegationEvent,
  Diagram,
  ElaborationData,
  EventRecord,
  ExecutionStatus,
  HealthStatus,
  Idea,
  KnowledgeSearchResult,
  MaterializationResult,
  Mission,
  MissionEvent,
  MissionMilestone,
  MissionWithDetails,
  Organization,
  OrgMember,
  PluginSlotMap,
  PRCheck,
  PRDetail,
  PRListItem,
  FennecDocument,
  DocumentVersion,
  Project,
  Proposal,
  Task,
  TaskGroup,
  TaskGroupWithTasks,
  TaskTimelineResult,
  VelocityTrendPoint,
  WorkflowInstance,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("fennec_token");
}

function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("fennec_token", token);
  } else {
    localStorage.removeItem("fennec_token");
  }
}

function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("fennec_refresh_token");
}

function setStoredRefreshToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("fennec_refresh_token", token);
  } else {
    localStorage.removeItem("fennec_refresh_token");
  }
}

async function attemptTokenRefresh(): Promise<boolean> {
  try {
    const refreshToken = getStoredRefreshToken();
    if (!refreshToken) return false;
    const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: refreshToken }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { token?: string; refreshToken?: string };
    if (data.token) setStoredToken(data.token);
    if (data.refreshToken) setStoredRefreshToken(data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}/api${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && !path.startsWith("/auth/")) {
    if (!isRefreshing) {
      isRefreshing = true;
      refreshPromise = attemptTokenRefresh().finally(() => {
        isRefreshing = false;
        refreshPromise = null;
      });
    }
    const refreshed = await (refreshPromise ?? Promise.resolve(false));
    if (refreshed) {
      // Retry the original request with the new token
      const newToken = getStoredToken();
      const retryHeaders: Record<string, string> = { ...headers };
      if (newToken) retryHeaders["Authorization"] = `Bearer ${newToken}`;
      const retryRes = await fetch(`${BASE_URL}/api${path}`, {
        ...init,
        headers: retryHeaders,
        credentials: "include",
      });
      if (retryRes.ok) return retryRes.json() as Promise<T>;
    }
    // Refresh failed or retry still 401 — redirect to login
    setStoredToken(null);
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error("Authentication required");
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${body}`);
  }
  return res.json() as Promise<T>;
}

function qs(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

export { getStoredToken, setStoredToken, getStoredRefreshToken, setStoredRefreshToken };

export const api = {
  health: () => request<HealthStatus>("/health"),

  /* ─── Auth ─────────────────────────────────────────── */

  auth: {
    login: (email: string, password: string) =>
      request<{ token: string; refreshToken: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    register: (email: string, password: string, name: string) =>
      request<{ token: string; refreshToken: string; user: AuthUser }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, name }),
      }),
    refresh: () =>
      request<{ token: string; refreshToken: string }>("/auth/refresh", { method: "POST" }),
    me: () => request<AuthUser>("/auth/me"),
  },

  /* ─── Organizations ────────────────────────────────── */

  orgs: {
    list: () => request<Organization[]>("/orgs"),
    get: (id: string) => request<Organization>(`/orgs/${id}`),
    create: (data: { name: string; slug?: string }) =>
      request<Organization>("/orgs", { method: "POST", body: JSON.stringify(data) }),
    listMembers: (orgId: string) =>
      request<OrgMember[]>(`/orgs/${orgId}/members`),
    addMember: (orgId: string, data: { email: string; role: string }) =>
      request<OrgMember>(`/orgs/${orgId}/members`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    updateMemberRole: (orgId: string, memberId: string, role: string) =>
      request<OrgMember>(`/orgs/${orgId}/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
    removeMember: (orgId: string, memberId: string) =>
      request<{ ok: boolean }>(`/orgs/${orgId}/members/${memberId}`, { method: "DELETE" }),
    createApiKey: (orgId: string, data: { label?: string }) =>
      request<ApiKey & { key: string }>(`/orgs/${orgId}/api-keys`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    listApiKeys: (orgId: string) =>
      request<ApiKey[]>(`/orgs/${orgId}/api-keys`),
    deleteApiKey: (orgId: string, keyId: string) =>
      request<{ ok: boolean }>(`/orgs/${orgId}/api-keys/${keyId}`, { method: "DELETE" }),
  },

  /* ─── Projects ───────────────────────────────────────── */

  projects: {
    list: () => request<Project[]>("/projects"),
    get: (id: string) => request<Project>(`/projects/${id}`),
    create: (data: { name: string; path: string }) =>
      request<Project>("/projects", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<Project, "name" | "description" | "config">>) =>
      request<Project>(`/projects/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    scan: (id: string) =>
      request<Record<string, unknown>>(`/projects/${id}/scan`, { method: "POST" }),
  },

  /* ─── Tasks ──────────────────────────────────────────── */

  tasks: {
    list: (params?: { projectId?: string; status?: string }) =>
      request<Task[]>(`/tasks${qs({ projectId: params?.projectId, status: params?.status })}`),
    get: (id: string) => request<Task>(`/tasks/${id}`),
    create: (data: { projectId: string; title: string; description?: string; priority?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }) =>
      request<Task>("/tasks", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Task>) =>
      request<Task>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    execute: (id: string) =>
      request<ExecutionStatus>(`/tasks/${id}/execute`, { method: "POST" }),
    cancelExecution: (id: string) =>
      request<{ ok: boolean }>(`/tasks/${id}/execute`, { method: "DELETE" }),
    getExecutionStatus: (id: string) =>
      request<ExecutionStatus>(`/tasks/${id}/execute/status`),
    executionStreamUrl: (id: string) =>
      `${BASE_URL}/api/tasks/${id}/execute/stream`,
    sendToAgent: (id: string, message: string) =>
      request<{ ok: boolean }>(`/tasks/${id}/execute/send`, {
        method: "POST",
        body: JSON.stringify({ message }),
      }),
    getDependencies: (id: string) =>
      request<{ dependsOn: Task[]; blockedBy: Task[] }>(`/tasks/${id}/dependencies`),
    createDependency: (id: string, dependsOnTaskId: string) =>
      request<{ id: number; taskId: string; dependsOnTaskId: string }>(`/tasks/${id}/dependencies`, {
        method: "POST",
        body: JSON.stringify({ dependsOnTaskId }),
      }),
    removeDependency: (taskId: string, depId: number) =>
      request<{ deleted: boolean }>(`/tasks/${taskId}/dependencies/${depId}`, { method: "DELETE" }),
    listSessions: (taskId: string) =>
      request<AgentSession[]>(`/tasks/${taskId}/sessions`),
    listSessionMessages: (taskId: string, sessionId: string) =>
      request<AgentMessage[]>(`/tasks/${taskId}/sessions/${sessionId}/messages`),
    listEdges: (projectId: string) =>
      request<{ taskId: string; dependsOnTaskId: string }[]>(`/tasks/edges?projectId=${projectId}`),
    import: (data: { projectId: string; format: string; content: string }) =>
      request<{ imported: number; tasks: Task[] }>("/tasks/import", { method: "POST", body: JSON.stringify(data) }),
  },

  /* ─── Agents ─────────────────────────────────────────── */

  agents: {
    list: () => request<AgentHandle[]>("/agents"),
    kill: (sessionId: string) =>
      request<{ ok: boolean }>(`/agents/${sessionId}`, { method: "DELETE" }),
    send: (sessionId: string, message: string) =>
      request<{ ok: boolean }>(`/agents/${sessionId}/send`, {
        method: "POST",
        body: JSON.stringify({ message }),
      }),
  },

  /* ─── Diagrams ───────────────────────────────────────── */

  diagrams: {
    list: (projectId?: string) =>
      request<Diagram[]>(`/diagrams${qs({ projectId })}`),
    get: (id: string) => request<Diagram>(`/diagrams/${id}`),
    create: (data: Omit<Diagram, "id" | "createdAt" | "updatedAt">) =>
      request<Diagram>("/diagrams", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<Diagram, "title" | "content" | "type">>) =>
      request<Diagram>(`/diagrams/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/diagrams/${id}`, { method: "DELETE" }),
  },

  /* ─── Task Groups ────────────────────────────────────── */

  taskGroups: {
    list: (params?: { projectId?: string; status?: string }) =>
      request<TaskGroup[]>(`/task-groups${qs({ projectId: params?.projectId, status: params?.status })}`),
    get: (id: string) => request<TaskGroupWithTasks>(`/task-groups/${id}`),
    create: (data: { projectId: string; title: string; description?: string }) =>
      request<TaskGroup>("/task-groups", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<TaskGroup, "title" | "description" | "status">>) =>
      request<TaskGroup>(`/task-groups/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    addTask: (groupId: string, taskId: string) =>
      request<unknown>(`/task-groups/${groupId}/tasks`, { method: "POST", body: JSON.stringify({ taskId }) }),
    removeTask: (groupId: string, taskId: string) =>
      request<{ deleted: boolean }>(`/task-groups/${groupId}/tasks/${taskId}`, { method: "DELETE" }),
    execute: (id: string) =>
      request<{ groupId: string; status: string; statusUrl: string }>(`/task-groups/${id}/execute`, { method: "POST" }),
    delete: (id: string) =>
      request<{ deleted: boolean }>(`/task-groups/${id}`, { method: "DELETE" }),
  },

  /* ─── Costs ──────────────────────────────────────────── */

  costs: {
    summary: (projectId?: string) =>
      request<CostSummary>(`/costs/summary${qs({ projectId })}`),
    breakdown: (projectId?: string) =>
      request<CostBreakdownItem[]>(`/costs/breakdown${qs({ projectId })}`),
  },

  /* ─── Ideas ──────────────────────────────────────────── */

  ideas: {
    list: (params?: { projectId?: string; status?: string }) =>
      request<Idea[]>(`/ideas${qs({ projectId: params?.projectId, status: params?.status })}`),
    get: (id: string) => request<Idea>(`/ideas/${id}`),
    create: (data: { projectId: string; title: string; content?: string }) =>
      request<Idea>("/ideas", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Idea>) =>
      request<Idea>(`/ideas/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/ideas/${id}`, { method: "DELETE" }),
    elaborate: (id: string, data: { depth: string; questions: unknown[] }) =>
      request<unknown>(`/ideas/${id}/elaborate`, { method: "POST", body: JSON.stringify(data) }),
    elaborateAI: (id: string) =>
      request<{ round: unknown; summary: string }>(`/ideas/${id}/elaborate-ai`, { method: "POST" }),
    synthesize: (id: string) =>
      request<{ proposal: Proposal }>(`/ideas/${id}/synthesize`, { method: "POST" }),
    getElaboration: (id: string) =>
      request<ElaborationData>(`/ideas/${id}/elaboration`),
    answerElaboration: (ideaId: string, roundId: string, answers: unknown[]) =>
      request<unknown>(`/ideas/${ideaId}/elaboration/${roundId}/answer`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      }),
  },

  /* ─── Proposals ──────────────────────────────────────── */

  proposals: {
    list: (params?: { projectId?: string; ideaId?: string; status?: string }) =>
      request<Proposal[]>(`/proposals${qs({
        projectId: params?.projectId,
        ideaId: params?.ideaId,
        status: params?.status,
      })}`),
    get: (id: string) => request<Proposal>(`/proposals/${id}`),
    create: (data: { projectId: string; title: string; ideaId?: string; description?: string }) =>
      request<Proposal>("/proposals", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Proposal>) =>
      request<Proposal>(`/proposals/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    submit: (id: string) =>
      request<Proposal>(`/proposals/${id}/submit`, { method: "POST" }),
    approve: (id: string, reviewNote?: string) =>
      request<Proposal>(`/proposals/${id}/approve`, {
        method: "POST",
        body: JSON.stringify({ reviewNote }),
      }),
    reject: (id: string, reason: string) =>
      request<Proposal>(`/proposals/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reviewNote: reason }),
      }),
  },

  /* ─── Workflows ──────────────────────────────────────── */

  workflows: {
    list: () => request<WorkflowInstance[]>("/workflows"),
    get: (id: string) => request<WorkflowInstance>(`/workflows/${id}`),
    getByTask: (taskId: string) => request<WorkflowInstance>(`/workflows/task/${taskId}`),
    completeStep: (id: string, step: string) =>
      request<WorkflowInstance>(`/workflows/${id}/step/${step}/complete`, { method: "POST" }),
    skipStep: (id: string, step: string) =>
      request<WorkflowInstance>(`/workflows/${id}/step/${step}/skip`, { method: "POST" }),
  },

  /* ─── Decisions ──────────────────────────────────────── */

  decisions: {
    list: (projectId?: string) =>
      request<Decision[]>(`/decisions${qs({ projectId })}`),
    create: (data: { projectId: string; title: string; rationale?: string; context?: string }) =>
      request<Decision>("/decisions", { method: "POST", body: JSON.stringify(data) }),
  },

  /* ─── Events ─────────────────────────────────────────── */

  events: {
    list: (params?: { projectId?: string; type?: string; limit?: number }) =>
      request<EventRecord[]>(`/events${qs({
        projectId: params?.projectId,
        type: params?.type,
        limit: params?.limit,
      })}`),
    create: (data: { type: string; payload: Record<string, unknown> }) =>
      request<EventRecord>("/events", { method: "POST", body: JSON.stringify(data) }),
  },

  /* ─── Chat ──────────────────────────────────────────── */

  chat: {
    threads: {
      list: (projectId?: string) =>
        request<ChatThread[]>(`/chat/threads${qs({ projectId })}`),
      get: (id: string) => request<ChatThread>(`/chat/threads/${id}`),
      create: (data: { title: string; projectId?: string; mode?: ChatThreadMode; metadata?: Record<string, unknown>; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }) =>
        request<ChatThread>("/chat/threads", { method: "POST", body: JSON.stringify(data) }),
      update: (id: string, data: { title?: string; projectId?: string | null; claudeSessionId?: string | null; mode?: ChatThreadMode; metadata?: Record<string, unknown>; agentPlugin?: string | null; runtimePlugin?: string | null; workspacePlugin?: string | null }) =>
        request<ChatThread>(`/chat/threads/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
      delete: (id: string) =>
        request<{ ok: boolean }>(`/chat/threads/${id}`, { method: "DELETE" }),
    },
    messages: {
      list: (threadId: string, limit?: number, offset?: number) =>
        request<ChatMessage[]>(`/chat/threads/${threadId}/messages${qs({ limit, offset })}`),
      create: (threadId: string, data: { role: ChatMessageRole; content: string; toolName?: string; toolCallId?: string; metadata?: Record<string, unknown> }) =>
        request<ChatMessage>(`/chat/threads/${threadId}/messages`, { method: "POST", body: JSON.stringify(data) }),
    },
    spawn: (threadId: string, workspacePath: string, opts?: { taskId?: string; taskTitle?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }) =>
      request<{ sessionId: string }>(`/chat/threads/${threadId}/spawn`, {
        method: "POST",
        body: JSON.stringify({ workspacePath, ...opts }),
      }),
    send: (threadId: string, message: string, workspacePath?: string, pluginOverrides?: { agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }) =>
      request<{ ok: boolean; sessionId?: string }>(`/chat/threads/${threadId}/send`, {
        method: "POST",
        body: JSON.stringify({ message, workspacePath, ...pluginOverrides }),
      }),
    reconnect: (threadId: string) =>
      request<AgentStatus>(`/chat/threads/${threadId}/reconnect`),
    agentStatus: (threadId: string) =>
      request<AgentStatus & { active: boolean }>(`/chat/threads/${threadId}/agent-status`),
    killAgent: (threadId: string) =>
      request<{ ok: boolean }>(`/chat/threads/${threadId}/agent`, { method: "DELETE" }),
    classify: (threadId: string, text: string, override?: ComplexityLevel) =>
      request<ClassificationResult>(`/chat/threads/${threadId}/classify`, {
        method: "POST",
        body: JSON.stringify({ text, override }),
      }),
    streamUrl: (threadId: string) =>
      `${BASE_URL}/api/chat/threads/${threadId}/stream`,
  },

  /* ─── Decompose ─────────────────────────────────────── */

  decompose: {
    start: (projectId: string, data: { intent: string; strategy?: DecompositionStrategy; proposalId?: string }) =>
      request<{ planId: string; status: string }>(`/projects/${projectId}/decompose`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    getPlan: (projectId: string, planId: string) =>
      request<{ planId: string; status: string; plan?: DecompositionPlan }>(`/projects/${projectId}/decompose/${planId}`),
    streamUrl: (projectId: string, planId: string) =>
      `${BASE_URL}/api/projects/${projectId}/decompose/${planId}/stream`,
    approve: (projectId: string, planId: string) =>
      request<MaterializationResult>(`/projects/${projectId}/decompose/${planId}/approve`, {
        method: "POST",
      }),
  },

  /* ─── Notifications ─────────────────────────────────── */

  notifications: {
    list: (params?: { unread?: boolean; limit?: number; offset?: number }) =>
      request<import("./types").AppNotification[]>(
        `/notifications${qs({
          unread: params?.unread ? "true" : undefined,
          limit: params?.limit,
          offset: params?.offset,
        })}`,
      ),
    unreadCount: () =>
      request<{ count: number }>("/notifications/unread-count"),
    markRead: (id: number) =>
      request<{ ok: boolean }>(`/notifications/${id}/read`, { method: "PATCH" }),
    markAllRead: () =>
      request<{ ok: boolean }>("/notifications/mark-all-read", { method: "POST" }),
  },

  /* ─── Knowledge ──────────────────────────────────────── */

  knowledge: {
    search: (query: string, projectId?: string, limit?: number) =>
      request<KnowledgeSearchResult[]>(`/knowledge/search${qs({ q: query, projectId, limit })}`),
  },

  /* ─── Missions ──────────────────────────────────────── */

  missions: {
    list: (params?: { projectId?: string; status?: string }) =>
      request<Mission[]>(`/missions${qs({ projectId: params?.projectId, status: params?.status })}`),
    get: (id: string) => request<MissionWithDetails>(`/missions/${id}`),
    start: (id: string) => request<MissionWithDetails>(`/missions/${id}/start`, { method: "POST" }),
    pause: (id: string) => request<Mission>(`/missions/${id}/pause`, { method: "POST" }),
    resume: (id: string) => request<MissionWithDetails>(`/missions/${id}/resume`, { method: "POST" }),
    cancel: (id: string) => request<Mission>(`/missions/${id}`, { method: "DELETE" }),
    milestones: (id: string) => request<MissionMilestone[]>(`/missions/${id}/milestones`),
    events: (id: string, limit?: number) => request<MissionEvent[]>(`/missions/${id}/events${qs({ limit })}`),
  },

  /* ─── Observability ────────────────────────────────── */

  observability: {
    dashboard: (projectId?: string) =>
      request<DashboardMetrics>(`/observability/dashboard${qs({ projectId })}`),
    agentWorkload: () =>
      request<AgentWorkloadEntry[]>("/observability/agents/workload"),
    taskTimeline: (taskId: string) =>
      request<TaskTimelineResult>(`/observability/tasks/${taskId}/timeline`),
    cycleTime: (projectId?: string, days?: number) =>
      request<CycleTimeStats>(`/observability/cycle-time${qs({ projectId, days })}`),
    velocity: (projectId?: string, days?: number) =>
      request<VelocityTrendPoint[]>(`/observability/velocity${qs({ projectId, days })}`),
    delegations: (projectId?: string, limit?: number) =>
      request<DelegationEvent[]>(`/observability/delegations${qs({ projectId, limit })}`),
    costTimeseries: (projectId?: string, period?: string, days?: number) =>
      request<CostTimeseriesPoint[]>(`/costs/timeseries${qs({ projectId, period, days })}`),
  },

  /* ─── PRs ─────────────────────────────────────────── */

  prs: {
    list: (projectId?: string) =>
      request<PRListItem[]>(`/prs${qs({ projectId })}`),
    get: (groupId: string) =>
      request<PRDetail>(`/prs/${groupId}`),
    diff: (groupId: string) =>
      request<{ diff: string }>(`/prs/${groupId}/diff`),
    checks: (groupId: string) =>
      request<{ checks: PRCheck[] }>(`/prs/${groupId}/checks`),
  },

  /* ─── Documents ────────────────────────────────────── */

  documents: {
    list: (params?: { projectId?: string; type?: string; parentId?: string }) =>
      request<FennecDocument[]>(`/documents${qs({ projectId: params?.projectId, type: params?.type, parentId: params?.parentId })}`),
    get: (id: string) => request<FennecDocument>(`/documents/${id}`),
    create: (data: { projectId: string; title: string; type: string; content?: string; parentId?: string }) =>
      request<FennecDocument>("/documents", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: { title?: string; content?: string; parentId?: string | null }) =>
      request<FennecDocument>(`/documents/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/documents/${id}`, { method: "DELETE" }),
    versions: (id: string) =>
      request<DocumentVersion[]>(`/documents/${id}/versions`),
    version: (id: string, v: number) =>
      request<DocumentVersion>(`/documents/${id}/versions/${v}`),
  },

  /* ─── Plugins ──────────────────────────────────────── */

  plugins: {
    list: () => request<PluginSlotMap>("/plugins"),
  },
};
