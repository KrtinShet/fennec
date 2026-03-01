"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/* ─── Projects ──────────────────────────────────────────── */

export function useProjects() {
  return useQuery({
    queryKey: ["projects"],
    queryFn: () => api.projects.list(),
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: ["projects", id],
    queryFn: () => api.projects.get(id),
    enabled: !!id,
  });
}

/* ─── Tasks ─────────────────────────────────────────────── */

export function useTasks(params?: { projectId?: string; status?: string }) {
  return useQuery({
    queryKey: ["tasks", params?.projectId, params?.status],
    queryFn: () => api.tasks.list(params),
  });
}

export function useTask(id: string) {
  return useQuery({
    queryKey: ["tasks", id],
    queryFn: () => api.tasks.get(id),
    enabled: !!id,
  });
}

export function useTaskDependencies(taskId: string) {
  return useQuery({
    queryKey: ["tasks", taskId, "dependencies"],
    queryFn: () => api.tasks.getDependencies(taskId),
    enabled: !!taskId,
  });
}

export function useTaskEdges(projectId: string) {
  return useQuery({
    queryKey: ["tasks", "edges", projectId],
    queryFn: () => api.tasks.listEdges(projectId),
    enabled: !!projectId,
  });
}

/* ─── Task Groups ──────────────────────────────────────── */

export function useTaskGroups(params?: { projectId?: string; status?: string }) {
  return useQuery({
    queryKey: ["task-groups", params?.projectId, params?.status],
    queryFn: () => api.taskGroups.list(params),
  });
}

export function useTaskGroup(id: string) {
  return useQuery({
    queryKey: ["task-groups", id],
    queryFn: () => api.taskGroups.get(id),
    enabled: !!id,
    refetchInterval: 5_000,
  });
}

/* ─── Agents ────────────────────────────────────────────── */

export function useAgents() {
  return useQuery({
    queryKey: ["agents"],
    queryFn: () => api.agents.list(),
    refetchInterval: 5_000,
  });
}

/* ─── Ideas ─────────────────────────────────────────────── */

export function useIdeas(params?: { projectId?: string; status?: string }) {
  return useQuery({
    queryKey: ["ideas", params?.projectId, params?.status],
    queryFn: () => api.ideas.list(params),
  });
}

/* ─── Proposals ─────────────────────────────────────────── */

export function useProposals(params?: { projectId?: string; ideaId?: string; status?: string }) {
  return useQuery({
    queryKey: ["proposals", params?.projectId, params?.ideaId, params?.status],
    queryFn: () => api.proposals.list(params),
  });
}

/* ─── Costs ─────────────────────────────────────────────── */

export function useCostSummary(projectId?: string) {
  return useQuery({
    queryKey: ["costs", "summary", projectId],
    queryFn: () => api.costs.summary(projectId),
  });
}

export function useCostBreakdown(projectId?: string) {
  return useQuery({
    queryKey: ["costs", "breakdown", projectId],
    queryFn: () => api.costs.breakdown(projectId),
  });
}

/* ─── Decisions ─────────────────────────────────────────── */

export function useDecisions(projectId?: string) {
  return useQuery({
    queryKey: ["decisions", projectId],
    queryFn: () => api.decisions.list(projectId),
  });
}

/* ─── Diagrams ──────────────────────────────────────────── */

export function useDiagrams(projectId?: string) {
  return useQuery({
    queryKey: ["diagrams", projectId],
    queryFn: () => api.diagrams.list(projectId),
  });
}

/* ─── Knowledge ─────────────────────────────────────────── */

export function useKnowledgeSearch(query: string, projectId?: string, limit?: number) {
  return useQuery({
    queryKey: ["knowledge", query, projectId, limit],
    queryFn: () => api.knowledge.search(query, projectId, limit),
    enabled: query.length > 0,
  });
}

/* ─── Events ────────────────────────────────────────────── */

export function useEvents(params?: { projectId?: string; type?: string; limit?: number }) {
  return useQuery({
    queryKey: ["events", params?.projectId, params?.type, params?.limit],
    queryFn: () => api.events.list(params),
  });
}

/* ─── Workflows ─────────────────────────────────────────── */

export function useWorkflows() {
  return useQuery({
    queryKey: ["workflows"],
    queryFn: () => api.workflows.list(),
  });
}

export function useWorkflow(id: string) {
  return useQuery({
    queryKey: ["workflows", id],
    queryFn: () => api.workflows.get(id),
    enabled: !!id,
  });
}

/* ─── Chat ──────────────────────────────────────────────── */

export function useChatThreads(projectId?: string) {
  return useQuery({
    queryKey: ["chat", "threads", projectId],
    queryFn: () => api.chat.threads.list(projectId),
  });
}

export function useChatThread(id: string) {
  return useQuery({
    queryKey: ["chat", "threads", id],
    queryFn: () => api.chat.threads.get(id),
    enabled: !!id,
  });
}

export function useChatMessages(threadId: string) {
  return useQuery({
    queryKey: ["chat", "messages", threadId],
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
  return useQuery({
    queryKey: ["missions", params?.projectId, params?.status],
    queryFn: () => api.missions.list(params),
  });
}

export function useMission(id: string) {
  return useQuery({
    queryKey: ["missions", id],
    queryFn: () => api.missions.get(id),
    enabled: !!id,
    refetchInterval: 5_000,
  });
}

export function useMissionMilestones(id: string) {
  return useQuery({
    queryKey: ["missions", id, "milestones"],
    queryFn: () => api.missions.milestones(id),
    enabled: !!id,
  });
}

export function useMissionEvents(id: string, limit?: number) {
  return useQuery({
    queryKey: ["missions", id, "events", limit],
    queryFn: () => api.missions.events(id, limit),
    enabled: !!id,
  });
}

/* ─── Plugins ──────────────────────────────────────────── */

export function usePlugins() {
  return useQuery({
    queryKey: ["plugins"],
    queryFn: () => api.plugins.list(),
    staleTime: 60_000, // plugins don't change often
  });
}
