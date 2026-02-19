/**
 * Centralized query key factory for React Query cache management.
 *
 * Hierarchy (invalidating a parent invalidates all children):
 *   workspace > project > thread > message
 *   workspace > project > task
 *   workspace > project > sprint
 *   workspace > project > flow > flowRun > flowRunStep
 *   workspace > project > flow > flowApproval
 *   workspace > project > conversation > conversationMessage
 *   workspace > project > activity
 *   workspace > project > dashboard
 *   workspace > project > cost
 *   workspace > repository > setupScript
 *   workspace > repository > mcpServer
 *   workspace > repository > envVar
 *   workspace > credentials
 *   workspace > integrations
 *   workspace > personas
 *   workspace > skills
 *   workspace > knowledge
 *   workspace > webhookMappings
 *   workspace > automations
 *   workspace > budget
 *   workspace > billing (subscription, usage)
 */

export const queryKeys = {
  // ── Auth ──────────────────────────────────────────────────
  auth: {
    session: () => ["session"] as const,
    sessions: () => ["sessions"] as const,
  },

  // ── Onboarding ────────────────────────────────────────────
  onboarding: {
    all: () => ["onboarding"] as const,
    status: () => ["onboarding", "status"] as const,
  },

  // ── Templates ─────────────────────────────────────────────
  templates: {
    all: () => ["templates"] as const,
  },

  // ── Workspaces ────────────────────────────────────────────
  workspaces: {
    all: () => ["workspaces"] as const,
    detail: (id: string) => ["workspaces", id] as const,
  },

  // ── Projects ──────────────────────────────────────────────
  projects: {
    all: () => ["projects"] as const,
    list: (workspaceId: string) => ["projects", workspaceId] as const,
    detail: (projectId: string) => ["project", projectId] as const,
  },

  // ── Threads ───────────────────────────────────────────────
  threads: {
    all: () => ["threads"] as const,
    list: (projectId: string) => ["threads", projectId] as const,
    detail: (threadId: string) => ["thread", threadId] as const,
    pr: (threadId: string) => ["thread-pr", threadId] as const,
  },

  // ── Messages ──────────────────────────────────────────────
  messages: {
    list: (threadId: string) => ["messages", threadId] as const,
    streaming: (threadId: string) =>
      ["messages", threadId, "streaming"] as const,
  },

  // ── Tasks ─────────────────────────────────────────────────
  tasks: {
    all: () => ["tasks"] as const,
    list: (projectId: string) => ["tasks", projectId] as const,
    bySprint: (sprintId: string) => ["tasks", "sprint", sprintId] as const,
    detail: (taskId: string) => ["task", taskId] as const,
  },

  // ── Sprints ───────────────────────────────────────────────
  sprints: {
    all: () => ["sprints"] as const,
    list: (projectId: string) => ["sprints", projectId] as const,
    detail: (sprintId: string) => ["sprint", sprintId] as const,
  },

  // ── Conversations ─────────────────────────────────────────
  conversations: {
    list: (projectId: string) => ["conversations", projectId] as const,
    detail: (conversationId: string) =>
      ["conversation", conversationId] as const,
    messages: (conversationId: string) =>
      ["conversation-messages", conversationId] as const,
  },

  // ── Execution Contexts ────────────────────────────────────
  executionContexts: {
    list: (conversationId: string) =>
      ["execution-contexts", conversationId] as const,
    detail: (contextId: string) => ["execution-context", contextId] as const,
  },

  // ── Flows ─────────────────────────────────────────────────
  flows: {
    all: () => ["flows"] as const,
    list: (projectId: string) => ["flows", projectId] as const,
    detail: (flowId: string) => ["flow", flowId] as const,
    runs: (flowId: string) => ["flow-runs", flowId] as const,
    allRuns: () => ["flow-runs"] as const,
    runSteps: (flowRunId: string) => ["flow-run-steps", flowRunId] as const,
    approvals: (projectId: string) => ["flow-approvals", projectId] as const,
    allApprovals: () => ["flow-approvals"] as const,
  },

  // ── Activity ──────────────────────────────────────────────
  activity: {
    list: (projectId: string, limit: number) =>
      ["activity", projectId, limit] as const,
  },

  // ── Dashboard ─────────────────────────────────────────────
  dashboard: {
    detail: (projectId: string) => ["dashboard", projectId] as const,
  },

  // ── Costs ─────────────────────────────────────────────────
  costs: {
    list: (projectId: string) => ["costs", projectId] as const,
    workspace: (workspaceId: string, timeRange?: unknown) =>
      ["workspace-costs", workspaceId, timeRange] as const,
    byModel: (workspaceId: string, timeRange?: unknown) =>
      ["cost-by-model", workspaceId, timeRange] as const,
    timeSeries: (workspaceId: string, groupBy: string, timeRange?: unknown) =>
      ["cost-time-series", workspaceId, groupBy, timeRange] as const,
    thread: (threadId: string) => ["thread-costs", threadId] as const,
  },

  // ── Repositories ──────────────────────────────────────────
  repositories: {
    all: () => ["repositories"] as const,
    list: (workspaceId: string) => ["repositories", workspaceId] as const,
    byProject: (projectId: string) =>
      ["repositories", "project", projectId] as const,
  },

  // ── Setup Scripts ─────────────────────────────────────────
  setupScripts: {
    detail: (repositoryId: string) => ["setupScript", repositoryId] as const,
  },

  // ── MCP Servers ───────────────────────────────────────────
  mcpServers: {
    list: (repositoryId: string) => ["mcpServers", repositoryId] as const,
  },

  // ── Environment Variables ─────────────────────────────────
  envVars: {
    list: (repositoryId: string) => ["envVars", repositoryId] as const,
  },

  // ── Credentials ───────────────────────────────────────────
  credentials: {
    list: (workspaceId: string) => ["credentials", workspaceId] as const,
  },

  // ── Integrations ──────────────────────────────────────────
  integrations: {
    list: (workspaceId: string) => ["integrations", workspaceId] as const,
  },

  // ── Personas ──────────────────────────────────────────────
  personas: {
    list: (workspaceId: string) => ["personas", workspaceId] as const,
  },

  // ── Skills ────────────────────────────────────────────────
  skills: {
    list: (workspaceId: string, projectId?: string) =>
      ["skills", workspaceId, projectId ?? "workspace"] as const,
    byWorkspace: (workspaceId: string) => ["skills", workspaceId] as const,
  },

  // ── Knowledge ─────────────────────────────────────────────
  knowledge: {
    list: (workspaceId: string, projectId?: string) =>
      ["knowledge", workspaceId, projectId ?? "workspace"] as const,
    byWorkspace: (workspaceId: string) => ["knowledge", workspaceId] as const,
    search: (workspaceId: string, query: string) =>
      ["knowledge", "search", workspaceId, query] as const,
  },

  // ── Webhook Flows ─────────────────────────────────────────
  webhookMappings: {
    list: (workspaceId: string) => ["webhook-mappings", workspaceId] as const,
  },

  // ── Automations ───────────────────────────────────────────
  automations: {
    list: (workspaceId: string) => ["automations", workspaceId] as const,
    detail: (automationId: string) => ["automation", automationId] as const,
  },

  // ── Budget ────────────────────────────────────────────────
  budget: {
    detail: (workspaceId: string) => ["budget", workspaceId] as const,
  },

  // ── Billing ───────────────────────────────────────────────
  billing: {
    creditBalance: () => ["credit-balance"] as const,
    creditHistory: (limit: number) => ["credit-history", limit] as const,
    subscription: (workspaceId: string) =>
      ["subscription", workspaceId] as const,
    usageReport: (workspaceId: string, options: Record<string, unknown>) =>
      ["usage-report", workspaceId, options] as const,
  },

  // ── GitHub ────────────────────────────────────────────────
  github: {
    repos: () => ["github", "repos"] as const,
    prs: (threadId: string) => ["github", "prs", threadId] as const,
    checkRuns: (threadId: string) => ["github", "checkRuns", threadId] as const,
    installations: (workspaceId: string) =>
      ["github", "installations", workspaceId] as const,
  },

  // ── Settings ─────────────────────────────────────────────
  settings: {
    list: (workspaceId: string) => ["settings", workspaceId] as const,
  },

  // ── Brain ─────────────────────────────────────────────────
  brain: {
    threadMessages: (threadId: string) =>
      ["thread", threadId, "messages"] as const,
  },
} as const;
