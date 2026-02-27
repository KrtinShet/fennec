import { eq, desc, asc } from "drizzle-orm";
import { agentSessions, agentMessages, type Database } from "@fennec/db";

export interface AgentSessionRow {
  id: string;
  taskId: string;
  agentPlugin: string;
  status: "active" | "idle" | "stuck" | "completed" | "errored";
  pid: number | null;
  startedAt: string;
  endedAt: string | null;
}

export interface AgentMessageRow {
  id: number;
  sessionId: string;
  role: "agent" | "system" | "user";
  content: string;
  timestamp: string;
}

function toSessionRow(row: typeof agentSessions.$inferSelect): AgentSessionRow {
  return {
    id: row.id,
    taskId: row.taskId,
    agentPlugin: row.agentPlugin,
    status: row.status,
    pid: row.pid,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
  };
}

function toMessageRow(row: typeof agentMessages.$inferSelect): AgentMessageRow {
  return {
    id: row.id,
    sessionId: row.sessionId,
    role: row.role,
    content: row.content,
    timestamp: row.timestamp.toISOString(),
  };
}

export class DrizzleAgentSessionStore {
  constructor(private db: Database) {}

  async createSession(data: {
    id: string;
    taskId: string;
    agentPlugin: string;
    pid?: number;
  }): Promise<AgentSessionRow> {
    const rows = await this.db
      .insert(agentSessions)
      .values({
        id: data.id,
        taskId: data.taskId,
        agentPlugin: data.agentPlugin,
        status: "active",
        pid: data.pid ?? null,
      })
      .returning();
    return toSessionRow(rows[0]!);
  }

  async updateSession(
    id: string,
    data: { status?: "active" | "idle" | "stuck" | "completed" | "errored"; endedAt?: Date },
  ): Promise<AgentSessionRow | null> {
    const updates: Record<string, unknown> = {};
    if (data.status) updates["status"] = data.status;
    if (data.endedAt) updates["endedAt"] = data.endedAt;

    if (Object.keys(updates).length === 0) return null;

    const rows = await this.db
      .update(agentSessions)
      .set(updates)
      .where(eq(agentSessions.id, id))
      .returning();
    if (rows.length === 0) return null;
    return toSessionRow(rows[0]!);
  }

  async getSession(id: string): Promise<AgentSessionRow | null> {
    const rows = await this.db
      .select()
      .from(agentSessions)
      .where(eq(agentSessions.id, id));
    if (rows.length === 0) return null;
    return toSessionRow(rows[0]!);
  }

  async listSessionsByTask(taskId: string): Promise<AgentSessionRow[]> {
    const rows = await this.db
      .select()
      .from(agentSessions)
      .where(eq(agentSessions.taskId, taskId))
      .orderBy(desc(agentSessions.startedAt));
    return rows.map(toSessionRow);
  }

  async appendMessage(data: {
    sessionId: string;
    role: "agent" | "system" | "user";
    content: string;
  }): Promise<AgentMessageRow> {
    const rows = await this.db
      .insert(agentMessages)
      .values({
        sessionId: data.sessionId,
        role: data.role,
        content: data.content,
      })
      .returning();
    return toMessageRow(rows[0]!);
  }

  async listMessages(sessionId: string): Promise<AgentMessageRow[]> {
    const rows = await this.db
      .select()
      .from(agentMessages)
      .where(eq(agentMessages.sessionId, sessionId))
      .orderBy(asc(agentMessages.id));
    return rows.map(toMessageRow);
  }
}
