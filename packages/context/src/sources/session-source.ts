import type { ContextChunk, ContextSource, TaskContext } from "../types.js";
import { createChunk } from "./base.js";

/**
 * A message from an agent session transcript.
 */
export interface SessionMessage {
  role: string;
  content: string;
  timestamp: Date;
}

/**
 * A completed agent session.
 */
export interface SessionRecord {
  id: string;
  taskId: string;
  agentPlugin: string;
  status: string;
  startedAt: Date;
  endedAt: Date | null;
}

/**
 * Interface for querying agent sessions and messages from the database.
 */
export interface SessionStore {
  listCompletedByProject(projectId: string, limit: number): Promise<SessionRecord[]>;
  getMessages(sessionId: string): Promise<SessionMessage[]>;
}

/**
 * Maximum number of past sessions to include.
 */
const MAX_SESSIONS = 3;

/**
 * Maximum number of messages per session to include.
 */
const MAX_MESSAGES_PER_SESSION = 20;

/**
 * Session source -- retrieves relevant past agent session transcripts.
 */
export function createSessionSource(store: SessionStore): ContextSource {
  return {
    name: "sessions",

    async gather(task: TaskContext): Promise<ContextChunk[]> {
      const sessions = await store.listCompletedByProject(
        task.projectId,
        MAX_SESSIONS,
      );
      if (sessions.length === 0) return [];

      const chunks: ContextChunk[] = [];

      for (const session of sessions) {
        const messages = await store.getMessages(session.id);
        if (messages.length === 0) continue;

        // Take the most recent messages to stay within token budgets
        const recentMessages = messages.slice(-MAX_MESSAGES_PER_SESSION);

        const transcript = recentMessages
          .map((m) => `[${m.role}] ${m.content.slice(0, 500)}`)
          .join("\n\n");

        const startDate = session.startedAt.toISOString().split("T")[0];

        chunks.push(
          createChunk(
            "sessions",
            `# Past Session: Task ${session.taskId} (${startDate})\nAgent: ${session.agentPlugin} | Status: ${session.status}\n\n${transcript}`,
            {
              type: "session-transcript",
              sessionId: session.id,
              taskId: session.taskId,
              status: session.status,
            },
          ),
        );
      }

      return chunks;
    },
  };
}
