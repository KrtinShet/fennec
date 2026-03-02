import type { EventBus } from "@fennec/core";

export interface UserPresence {
  userId: string;
  email: string;
  orgId: string;
  lastActive: string;
  currentAction?: string;
}

export interface AgentPresence {
  sessionId: string;
  taskId?: string;
  userId?: string;
  orgId?: string;
  status: "running" | "completed" | "failed";
  startedAt: string;
}

interface InternalUserEntry {
  userId: string;
  email: string;
  orgId: string;
  lastActive: number;
  currentAction?: string;
}

interface InternalAgentEntry {
  sessionId: string;
  taskId?: string;
  userId?: string;
  orgId?: string;
  status: "running" | "completed" | "failed";
  startedAt: number;
}

const ACTIVITY_TTL_MS = 5 * 60 * 1000; // 5 minutes

export class PresenceService {
  private users = new Map<string, InternalUserEntry>();
  private agents = new Map<string, InternalAgentEntry>();

  constructor(private eventBus: EventBus) {}

  start(): void {
    this.eventBus.on("agent.spawned", (data) => {
      const { session } = data;
      this.agents.set(session.sessionId, {
        sessionId: session.sessionId,
        taskId: session.taskId,
        status: "running",
        startedAt: Date.now(),
      });
    });

    this.eventBus.on("agent.completed", (data) => {
      const entry = this.agents.get(data.handle.sessionId);
      if (entry) {
        entry.status = "completed";
      }
    });

    this.eventBus.on("agent.stuck", (data) => {
      const entry = this.agents.get(data.handle.sessionId);
      if (entry) {
        entry.status = "failed";
      }
    });

    this.eventBus.on("task.status_changed", (_data) => {
      // task.status_changed doesn't carry userId/orgId in EventMap,
      // so we can't track user activity from it directly.
      // User presence is tracked via API calls (trackActivity).
    });
  }

  trackActivity(userId: string, orgId: string, email: string, action: string): void {
    const existing = this.users.get(userId);
    this.users.set(userId, {
      userId,
      email: email || existing?.email || "",
      orgId,
      lastActive: Date.now(),
      currentAction: action,
    });
  }

  getOnlineUsers(orgId: string): UserPresence[] {
    const cutoff = Date.now() - ACTIVITY_TTL_MS;
    const result: UserPresence[] = [];
    for (const entry of this.users.values()) {
      if (entry.orgId === orgId && entry.lastActive >= cutoff) {
        result.push({
          userId: entry.userId,
          email: entry.email,
          orgId: entry.orgId,
          lastActive: new Date(entry.lastActive).toISOString(),
          currentAction: entry.currentAction,
        });
      }
    }
    return result;
  }

  getActiveAgents(orgId: string): AgentPresence[] {
    const result: AgentPresence[] = [];
    for (const entry of this.agents.values()) {
      if (entry.orgId === orgId && entry.status === "running") {
        result.push({
          sessionId: entry.sessionId,
          taskId: entry.taskId,
          userId: entry.userId,
          orgId: entry.orgId,
          status: entry.status,
          startedAt: new Date(entry.startedAt).toISOString(),
        });
      }
    }
    return result;
  }

  /** Remove stale entries. Can be called periodically. */
  cleanup(): void {
    const cutoff = Date.now() - ACTIVITY_TTL_MS;
    for (const [key, entry] of this.users) {
      if (entry.lastActive < cutoff) {
        this.users.delete(key);
      }
    }
    // Remove completed/failed agents older than TTL
    for (const [key, entry] of this.agents) {
      if (entry.status !== "running" && entry.startedAt < cutoff) {
        this.agents.delete(key);
      }
    }
  }
}
