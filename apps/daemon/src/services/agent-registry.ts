/**
 * Unified agent registry — tracks all agent sessions across agent types.
 *
 * This registry provides a single place to query which agents are running,
 * what files they are touching, and whether any file-level conflicts exist
 * between concurrent agents.  It emits events via the core EventBus so that
 * other services (presence, notifications, cost tracking) can react.
 */

import type { EventBus } from "@fennec/core";

// --- Public types ---

export type AgentType = "claude-code" | "codex" | "gemini" | "custom";

export type AgentRegistryStatus =
  | "spawning"
  | "active"
  | "idle"
  | "stuck"
  | "completed"
  | "failed";

export interface AgentRegistryEntry {
  sessionId: string;
  taskId: string;
  projectId: string;
  agentType: AgentType;
  status: AgentRegistryStatus;
  branch: string;
  startedAt: Date;
  lastActivityAt: Date;
  filesModified: string[];
  tokenUsage: { input: number; output: number; cost: number };
}

export type AgentRegistryNewEntry = Omit<
  AgentRegistryEntry,
  "startedAt" | "lastActivityAt"
>;

// --- Registry factory ---

export interface AgentRegistry {
  register(entry: AgentRegistryNewEntry): void;
  update(sessionId: string, updates: Partial<AgentRegistryEntry>): void;
  unregister(sessionId: string): void;
  getAll(): AgentRegistryEntry[];
  getByProject(projectId: string): AgentRegistryEntry[];
  getByStatus(status: AgentRegistryStatus): AgentRegistryEntry[];
  /**
   * Detect file-level conflicts: returns a map of file path to the list of
   * session IDs that are concurrently modifying that file.  Only files touched
   * by two or more active sessions are included.
   */
  getConflictingFiles(projectId: string): Map<string, string[]>;
}

export function createAgentRegistry(_eventBus?: EventBus): AgentRegistry {
  const entries = new Map<string, AgentRegistryEntry>();

  function register(newEntry: AgentRegistryNewEntry): void {
    const now = new Date();
    const entry: AgentRegistryEntry = {
      ...newEntry,
      startedAt: now,
      lastActivityAt: now,
    };
    entries.set(entry.sessionId, entry);
  }

  function update(
    sessionId: string,
    updates: Partial<AgentRegistryEntry>,
  ): void {
    const existing = entries.get(sessionId);
    if (!existing) return;

    Object.assign(existing, updates);
    // Always bump lastActivityAt on update
    existing.lastActivityAt = new Date();
  }

  function unregister(sessionId: string): void {
    entries.delete(sessionId);
  }

  function getAll(): AgentRegistryEntry[] {
    return [...entries.values()];
  }

  function getByProject(projectId: string): AgentRegistryEntry[] {
    return [...entries.values()].filter((e) => e.projectId === projectId);
  }

  function getByStatus(status: AgentRegistryStatus): AgentRegistryEntry[] {
    return [...entries.values()].filter((e) => e.status === status);
  }

  function getConflictingFiles(projectId: string): Map<string, string[]> {
    // Only consider active/idle/stuck sessions (not completed/failed/spawning)
    const activeSessions = [...entries.values()].filter(
      (e) =>
        e.projectId === projectId &&
        (e.status === "active" || e.status === "idle" || e.status === "stuck"),
    );

    // Build file -> sessionId[] map
    const fileToSessions = new Map<string, string[]>();
    for (const session of activeSessions) {
      for (const file of session.filesModified) {
        let sessions = fileToSessions.get(file);
        if (!sessions) {
          sessions = [];
          fileToSessions.set(file, sessions);
        }
        sessions.push(session.sessionId);
      }
    }

    // Filter to only files with 2+ sessions
    const conflicts = new Map<string, string[]>();
    for (const [file, sessionIds] of fileToSessions) {
      if (sessionIds.length >= 2) {
        conflicts.set(file, sessionIds);
      }
    }

    return conflicts;
  }

  return {
    register,
    update,
    unregister,
    getAll,
    getByProject,
    getByStatus,
    getConflictingFiles,
  };
}
