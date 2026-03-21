"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import type { AgentHandle } from "@/lib/types";

/* ─── Types ──────────────────────────────────────────────── */

export interface UserPresence {
  userId: string;
  name: string;
  email: string;
  role: string;
  online: boolean;
  lastSeen?: string;
  currentActivity?: string;
}

export interface AgentPresence {
  sessionId: string;
  taskId?: string;
  taskTitle?: string;
  spawnedBy?: string;
  startedAt?: number;
  status?: string;
}

export interface PresenceData {
  users: UserPresence[];
  agents: AgentPresence[];
  isLoading: boolean;
}

/* ─── Hook ───────────────────────────────────────────────── */

/**
 * Polls org members and active agents to build a presence view.
 * Returns online users and active agents with their task context.
 * Refreshes every 5 seconds.
 */
export function usePresence(): PresenceData {
  const { user, authEnabled } = useAuth();
  const orgId = user?.orgId ?? "";

  // Fetch org members (only when auth is enabled)
  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["presence", "members", orgId],
    queryFn: () => api.orgs.listMembers(orgId),
    enabled: authEnabled && !!orgId,
    refetchInterval: 5_000,
    staleTime: 3_000,
  });

  // Fetch active agents (always available)
  const { data: agents, isLoading: agentsLoading } = useQuery({
    queryKey: ["presence", "agents"],
    queryFn: () => api.agents.list(),
    enabled: authEnabled,
    refetchInterval: 5_000,
    staleTime: 3_000,
  });

  const users: UserPresence[] = (members ?? []).map((m) => ({
    userId: m.userId,
    name: m.name ?? "Unknown",
    email: m.email,
    role: m.role,
    online: m.userId === user?.id, // Current user is always online; others would need presence tracking
  }));

  const agentPresences: AgentPresence[] = (agents ?? []).map((a: AgentHandle) => ({
    sessionId: a.sessionId,
    taskId: a.taskId,
    status: a.status,
    startedAt: a.startedAt,
  }));

  return {
    users,
    agents: agentPresences,
    isLoading: membersLoading || agentsLoading,
  };
}
