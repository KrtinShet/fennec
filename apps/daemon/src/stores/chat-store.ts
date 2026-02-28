import { eq, desc } from "drizzle-orm";
import { chatThreads, chatMessages, type Database } from "@fennec/db";
import type { ChatStore } from "../routes/chat.js";

export class DrizzleChatStore implements ChatStore {
  constructor(private db: Database) {}

  async createThread(data: { projectId?: string; title: string; mode?: string; metadata?: Record<string, unknown>; agentPlugin?: string | null; runtimePlugin?: string | null; workspacePlugin?: string | null }) {
    const values: Record<string, unknown> = {
      projectId: data.projectId ?? null,
      title: data.title,
      metadata: data.metadata ?? {},
    };
    if (data.mode) {
      values["mode"] = data.mode;
    }
    if (data.agentPlugin !== undefined) {
      values["agentPlugin"] = data.agentPlugin;
    }
    if (data.runtimePlugin !== undefined) {
      values["runtimePlugin"] = data.runtimePlugin;
    }
    if (data.workspacePlugin !== undefined) {
      values["workspacePlugin"] = data.workspacePlugin;
    }
    const rows = await this.db
      .insert(chatThreads)
      .values(values as typeof chatThreads.$inferInsert)
      .returning();
    return rows[0]!;
  }

  async listThreads(filter?: { projectId?: string }) {
    if (filter?.projectId) {
      return this.db
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.projectId, filter.projectId))
        .orderBy(desc(chatThreads.updatedAt));
    }
    return this.db
      .select()
      .from(chatThreads)
      .orderBy(desc(chatThreads.updatedAt));
  }

  async getThread(id: string) {
    const rows = await this.db
      .select()
      .from(chatThreads)
      .where(eq(chatThreads.id, id));
    return rows[0] ?? null;
  }

  async updateThread(id: string, data: Record<string, unknown>) {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if ("title" in data) values["title"] = data["title"];
    if ("metadata" in data) values["metadata"] = data["metadata"];
    if ("claudeSessionId" in data) values["claudeSessionId"] = data["claudeSessionId"];
    if ("projectId" in data) values["projectId"] = data["projectId"];
    if ("mode" in data) values["mode"] = data["mode"];
    if ("agentPlugin" in data) values["agentPlugin"] = data["agentPlugin"];
    if ("runtimePlugin" in data) values["runtimePlugin"] = data["runtimePlugin"];
    if ("workspacePlugin" in data) values["workspacePlugin"] = data["workspacePlugin"];

    const rows = await this.db
      .update(chatThreads)
      .set(values)
      .where(eq(chatThreads.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async deleteThread(id: string) {
    const rows = await this.db
      .delete(chatThreads)
      .where(eq(chatThreads.id, id))
      .returning();
    return rows.length > 0;
  }

  async createMessage(data: {
    threadId: string;
    role: "user" | "assistant" | "system" | "tool_use" | "tool_result";
    content: string;
    toolName?: string;
    toolCallId?: string;
    metadata?: Record<string, unknown>;
  }) {
    const rows = await this.db
      .insert(chatMessages)
      .values({
        threadId: data.threadId,
        role: data.role,
        content: data.content,
        toolName: data.toolName ?? null,
        toolCallId: data.toolCallId ?? null,
        metadata: data.metadata ?? {},
      })
      .returning();
    return rows[0]!;
  }

  async listMessages(threadId: string, limit?: number, offset?: number) {
    let query = this.db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.threadId, threadId))
      .orderBy(chatMessages.createdAt)
      .$dynamic();

    if (limit !== undefined) {
      query = query.limit(limit);
    }
    if (offset !== undefined) {
      query = query.offset(offset);
    }

    return query;
  }
}
