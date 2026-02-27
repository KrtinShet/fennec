import { Hono } from "hono";
import { z } from "zod";

export interface ChatStore {
  createThread(data: { projectId?: string; title: string; metadata?: Record<string, unknown> }): Promise<unknown>;
  listThreads(filter?: { projectId?: string }): Promise<unknown[]>;
  getThread(id: string): Promise<unknown | null>;
  updateThread(id: string, data: Record<string, unknown>): Promise<unknown | null>;
  deleteThread(id: string): Promise<boolean>;
  createMessage(data: {
    threadId: string;
    role: "user" | "assistant" | "system" | "tool_use" | "tool_result";
    content: string;
    toolName?: string;
    toolCallId?: string;
    metadata?: Record<string, unknown>;
  }): Promise<unknown>;
  listMessages(threadId: string, limit?: number, offset?: number): Promise<unknown[]>;
}

const createThreadSchema = z.object({
  projectId: z.string().uuid().optional(),
  title: z.string().min(1, "title is required"),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const updateThreadSchema = z.object({
  title: z.string().min(1).optional(),
  projectId: z.string().uuid().nullable().optional(),
  claudeSessionId: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const validRoles = ["user", "assistant", "system", "tool_use", "tool_result"] as const;

const createMessageSchema = z.object({
  role: z.enum(validRoles),
  content: z.string().min(1, "content is required"),
  toolName: z.string().optional(),
  toolCallId: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export function chatRoutes(store: ChatStore): Hono {
  const app = new Hono();

  // GET /api/chat/threads
  app.get("/api/chat/threads", async (c) => {
    const projectId = c.req.query("projectId");
    const threads = await store.listThreads(projectId ? { projectId } : undefined);
    return c.json(threads);
  });

  // POST /api/chat/threads
  app.post("/api/chat/threads", async (c) => {
    const body = await c.req.json();
    const parsed = createThreadSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const thread = await store.createThread(parsed.data);
    return c.json(thread, 201);
  });

  // GET /api/chat/threads/:id
  app.get("/api/chat/threads/:id", async (c) => {
    const thread = await store.getThread(c.req.param("id"));
    if (!thread) {
      return c.json({ error: "Thread not found" }, 404);
    }
    return c.json(thread);
  });

  // PATCH /api/chat/threads/:id
  app.patch("/api/chat/threads/:id", async (c) => {
    const body = await c.req.json();
    const parsed = updateThreadSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const thread = await store.updateThread(c.req.param("id"), parsed.data);
    if (!thread) {
      return c.json({ error: "Thread not found" }, 404);
    }
    return c.json(thread);
  });

  // DELETE /api/chat/threads/:id
  app.delete("/api/chat/threads/:id", async (c) => {
    const deleted = await store.deleteThread(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "Thread not found" }, 404);
    }
    return c.json({ ok: true });
  });

  // GET /api/chat/threads/:id/messages
  app.get("/api/chat/threads/:id/messages", async (c) => {
    const threadId = c.req.param("id");
    const thread = await store.getThread(threadId);
    if (!thread) {
      return c.json({ error: "Thread not found" }, 404);
    }

    const limitParam = c.req.query("limit");
    const offsetParam = c.req.query("offset");
    const limit = limitParam ? parseInt(limitParam, 10) : undefined;
    const offset = offsetParam ? parseInt(offsetParam, 10) : undefined;

    if (limitParam && (isNaN(limit!) || limit! < 0)) {
      return c.json({ error: "limit must be a non-negative integer" }, 400);
    }
    if (offsetParam && (isNaN(offset!) || offset! < 0)) {
      return c.json({ error: "offset must be a non-negative integer" }, 400);
    }

    const messages = await store.listMessages(threadId, limit, offset);
    return c.json(messages);
  });

  // POST /api/chat/threads/:id/messages
  app.post("/api/chat/threads/:id/messages", async (c) => {
    const threadId = c.req.param("id");
    const thread = await store.getThread(threadId);
    if (!thread) {
      return c.json({ error: "Thread not found" }, 404);
    }

    const body = await c.req.json();
    const parsed = createMessageSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const message = await store.createMessage({
      threadId,
      ...parsed.data,
    });
    return c.json(message, 201);
  });

  return app;
}
