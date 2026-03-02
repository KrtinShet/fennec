"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";

/**
 * Hook to extract the current org ID for use in query keys.
 * When orgId is included, switching orgs invalidates all caches.
 * In local-only mode, orgId is undefined and keys work as before.
 */
function useOrgId(): string | undefined {
  const { user, authEnabled } = useAuth();
  if (!authEnabled) return undefined;
  return user?.orgId;
}

/* ─── Projects ──────────────────────────────────────────── */

export function useProjects() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["projects", { orgId }],
    queryFn: () => api.projects.list(),
  });
}

export function useProject(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["projects", id, { orgId }],
    queryFn: () => api.projects.get(id),
    enabled: !!id,
  });
}

/* ─── Tasks ─────────────────────────────────────────────── */

export function useTasks(params?: { projectId?: string; status?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["tasks", params?.projectId, params?.status, { orgId }],
    queryFn: () => api.tasks.list(params),
  });
}

export function useTask(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["tasks", id, { orgId }],
    queryFn: () => api.tasks.get(id),
    enabled: !!id,
  });
}

export function useTaskDependencies(taskId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["tasks", taskId, "dependencies", { orgId }],
    queryFn: () => api.tasks.getDependencies(taskId),
    enabled: !!taskId,
  });
}

export function useTaskEdges(projectId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["tasks", "edges", projectId, { orgId }],
    queryFn: () => api.tasks.listEdges(projectId),
    enabled: !!projectId,
  });
}

/* ─── Task Groups ──────────────────────────────────────── */

export function useTaskGroups(params?: { projectId?: string; status?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["task-groups", params?.projectId, params?.status, { orgId }],
    queryFn: () => api.taskGroups.list(params),
  });
}

export function useTaskGroup(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["task-groups", id, { orgId }],
    queryFn: () => api.taskGroups.get(id),
    enabled: !!id,
    refetchInterval: 5_000,
  });
}

/* ─── Agents ────────────────────────────────────────────── */

export function useAgents() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["agents", { orgId }],
    queryFn: () => api.agents.list(),
    refetchInterval: 5_000,
  });
}

/* ─── Ideas ─────────────────────────────────────────────── */

export function useIdeas(params?: { projectId?: string; status?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["ideas", params?.projectId, params?.status, { orgId }],
    queryFn: () => api.ideas.list(params),
  });
}

/* ─── Proposals ─────────────────────────────────────────── */

export function useProposals(params?: { projectId?: string; ideaId?: string; status?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["proposals", params?.projectId, params?.ideaId, params?.status, { orgId }],
    queryFn: () => api.proposals.list(params),
  });
}

/* ─── Costs ─────────────────────────────────────────────── */

export function useCostSummary(projectId?: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["costs", "summary", projectId, { orgId }],
    queryFn: () => api.costs.summary(projectId),
  });
}

export function useCostBreakdown(projectId?: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["costs", "breakdown", projectId, { orgId }],
    queryFn: () => api.costs.breakdown(projectId),
  });
}

/* ─── Decisions ─────────────────────────────────────────── */

export function useDecisions(projectId?: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["decisions", projectId, { orgId }],
    queryFn: () => api.decisions.list(projectId),
  });
}

/* ─── Diagrams ──────────────────────────────────────────── */

export function useDiagrams(projectId?: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["diagrams", projectId, { orgId }],
    queryFn: () => api.diagrams.list(projectId),
  });
}

/* ─── Knowledge ─────────────────────────────────────────── */

export function useKnowledgeSearch(query: string, projectId?: string, limit?: number) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["knowledge", query, projectId, limit, { orgId }],
    queryFn: () => api.knowledge.search(query, projectId, limit),
    enabled: query.length > 0,
  });
}

/* ─── Events ────────────────────────────────────────────── */

export function useEvents(params?: { projectId?: string; type?: string; limit?: number }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["events", params?.projectId, params?.type, params?.limit, { orgId }],
    queryFn: () => api.events.list(params),
  });
}

/* ─── Workflows ─────────────────────────────────────────── */

export function useWorkflows() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["workflows", { orgId }],
    queryFn: () => api.workflows.list(),
  });
}

export function useWorkflow(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["workflows", id, { orgId }],
    queryFn: () => api.workflows.get(id),
    enabled: !!id,
  });
}

/* ─── Chat ──────────────────────────────────────────────── */

export function useChatThreads(projectId?: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["chat", "threads", projectId, { orgId }],
    queryFn: () => api.chat.threads.list(projectId),
  });
}

export function useChatThread(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["chat", "threads", id, { orgId }],
    queryFn: () => api.chat.threads.get(id),
    enabled: !!id,
  });
}

export function useChatMessages(threadId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["chat", "messages", threadId, { orgId }],
    queryFn: () => api.chat.messages.list(threadId),
    enabled: !!threadId,
  });
}

/* ─── Health ────────────────────────────────────────────── */

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => api.health(),
    refetchInterval: 10_000,
  });
}

/* ─── Missions ─────────────────────────────────────────── */

export function useMissions(params?: { projectId?: string; status?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["missions", params?.projectId, params?.status, { orgId }],
    queryFn: () => api.missions.list(params),
  });
}

export function useMission(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["missions", id, { orgId }],
    queryFn: () => api.missions.get(id),
    enabled: !!id,
    refetchInterval: 5_000,
  });
}

export function useMissionMilestones(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["missions", id, "milestones", { orgId }],
    queryFn: () => api.missions.milestones(id),
    enabled: !!id,
  });
}

export function useMissionEvents(id: string, limit?: number) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["missions", id, "events", limit, { orgId }],
    queryFn: () => api.missions.events(id, limit),
    enabled: !!id,
  });
}

/* ─── Plugins ──────────────────────────────────────────── */

export function usePlugins() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["plugins", { orgId }],
    queryFn: () => api.plugins.list(),
    staleTime: 60_000, // plugins don't change often
  });
}
