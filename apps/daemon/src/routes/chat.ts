import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import type { ChatAgentManager, ChatSSEEvent } from "../stores/chat-agent-manager.js";
import { classifyComplexity, type ComplexityLevel } from "../classifier.js";

export type ChatThreadMode = "planning" | "execution";

export interface ChatStore {
  createThread(data: { projectId?: string; title: string; mode?: ChatThreadMode; metadata?: Record<string, unknown>; agentPlugin?: string | null; runtimePlugin?: string | null; workspacePlugin?: string | null }): Promise<unknown>;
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

const chatThreadModes = ["planning", "execution"] as const;
const complexityLevels = ["trivial", "simple", "standard", "critical"] as const;

const createThreadSchema = z.object({
  projectId: z.string().uuid().optional(),
  title: z.string().min(1, "title is required"),
  mode: z.enum(chatThreadModes).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  agentPlugin: z.string().nullable().optional(),
  runtimePlugin: z.string().nullable().optional(),
  workspacePlugin: z.string().nullable().optional(),
});

const updateThreadSchema = z.object({
  title: z.string().min(1).optional(),
  projectId: z.string().uuid().nullable().optional(),
  claudeSessionId: z.string().nullable().optional(),
  mode: z.enum(chatThreadModes).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  agentPlugin: z.string().nullable().optional(),
  runtimePlugin: z.string().nullable().optional(),
  workspacePlugin: z.string().nullable().optional(),
});

const classifySchema = z.object({
  text: z.string().min(1, "text is required"),
  override: z.enum(complexityLevels).optional(),
});

const validRoles = ["user", "assistant", "system", "tool_use", "tool_result"] as const;

const createMessageSchema = z.object({
  role: z.enum(validRoles),
  content: z.string().min(1, "content is required"),
  toolName: z.string().optional(),
  toolCallId: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const spawnSchema = z.object({
  workspacePath: z.string().min(1, "workspacePath is required"),
  taskId: z.string().optional(),
  taskTitle: z.string().optional(),
  agentPlugin: z.string().optional(),
  runtimePlugin: z.string().optional(),
  workspacePlugin: z.string().optional(),
});

const sendMessageSchema = z.object({
  message: z.string().min(1, "message is required"),
  workspacePath: z.string().optional(),
  agentPlugin: z.string().optional(),
  runtimePlugin: z.string().optional(),
  workspacePlugin: z.string().optional(),
});

export function chatRoutes(store: ChatStore, agentManager?: ChatAgentManager): Hono {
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

  // --- Agent Bridge Routes (require ChatAgentManager) ---

  if (agentManager) {
    // POST /api/chat/threads/:id/spawn — spawn agent for chat thread
    app.post("/api/chat/threads/:id/spawn", async (c) => {
      const threadId = c.req.param("id");
      const thread = (await store.getThread(threadId)) as { id: string; mode?: string; metadata?: Record<string, unknown>; claudeSessionId?: string | null } | null;
      if (!thread) {
        return c.json({ error: "Thread not found" }, 404);
      }

      const body = await c.req.json();
      const parsed = spawnSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
      }

      const mode = (thread.mode ?? "planning") as ChatThreadMode;
      const complexity = thread.metadata?.["complexity"] as ComplexityLevel | undefined;

      try {
        // Read plugin overrides from thread record + request body (body wins)
        const threadRecord = thread as { agentPlugin?: string | null; runtimePlugin?: string | null; workspacePlugin?: string | null };
        const result = await agentManager.spawn(threadId, {
          workspacePath: parsed.data.workspacePath,
          claudeSessionId: thread.claudeSessionId,
          mode,
          complexity,
          taskId: parsed.data.taskId,
          taskTitle: parsed.data.taskTitle,
          agentPlugin: parsed.data.agentPlugin ?? threadRecord.agentPlugin ?? undefined,
          runtimePlugin: parsed.data.runtimePlugin ?? threadRecord.runtimePlugin ?? undefined,
          workspacePlugin: parsed.data.workspacePlugin ?? threadRecord.workspacePlugin ?? undefined,
        });
        return c.json(result, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to spawn agent";
        return c.json({ error: msg }, 500);
      }
    });

    // GET /api/chat/threads/:id/stream — SSE stream of agent output
    app.get("/api/chat/threads/:id/stream", async (c) => {
      const threadId = c.req.param("id");
      const thread = await store.getThread(threadId);
      if (!thread) {
        return c.json({ error: "Thread not found" }, 404);
      }

      const activeSession = agentManager.getActiveSession(threadId);
      if (!activeSession) {
        return c.json({ error: "No active agent for this thread" }, 404);
      }

      return streamSSE(c, async (stream) => {
        let closed = false;

        // Single subscription handles both streaming and done detection
        await new Promise<void>((resolve) => {
          const unsubscribe = agentManager.subscribe(threadId, (event: ChatSSEEvent) => {
            if (closed) return;
            void stream.writeSSE({
              event: event.type,
              data: JSON.stringify(event),
            });
            // Resolve when agent is done or errored
            if (event.type === "done" || event.type === "error") {
              closed = true;
              unsubscribe();
              resolve();
            }
          });

          // Send initial status
          void stream.writeSSE({
            event: "status",
            data: JSON.stringify({ type: "status", state: activeSession.state }),
          });

          stream.onAbort(() => {
            closed = true;
            unsubscribe();
            resolve();
          });
        });
      });
    });

    // POST /api/chat/threads/:id/send — send user message and respawn agent
    app.post("/api/chat/threads/:id/send", async (c) => {
      const threadId = c.req.param("id");
      const thread = (await store.getThread(threadId)) as { id: string; mode?: string; metadata?: Record<string, unknown>; claudeSessionId?: string | null } | null;
      if (!thread) {
        return c.json({ error: "Thread not found" }, 404);
      }

      const body = await c.req.json();
      const parsed = sendMessageSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
      }

      // Save user message to chat_messages
      await store.createMessage({
        threadId,
        role: "user",
        content: parsed.data.message,
      });

      // Kill existing agent if running (stdin is closed, can't write to it)
      try {
        await agentManager.kill(threadId);
      } catch {
        // No agent running — that's fine
      }

      // Respawn agent with updated context (includes the new user message)
      const mode = (thread.mode ?? "planning") as ChatThreadMode;
      const complexity = thread.metadata?.["complexity"] as ComplexityLevel | undefined;

      // workspacePath comes from validated body or defaults to cwd
      const workspacePath = parsed.data.workspacePath;

      try {
        // Pass claudeSessionId as null — skip --resume since we just killed the agent.
        // This avoids the 5s stale session check delay.
        const threadRecord = thread as { agentPlugin?: string | null; runtimePlugin?: string | null; workspacePlugin?: string | null };
        const result = await agentManager.spawn(threadId, {
          workspacePath: workspacePath ?? process.cwd(),
          claudeSessionId: null,
          mode,
          complexity,
          agentPlugin: parsed.data.agentPlugin ?? threadRecord.agentPlugin ?? undefined,
          runtimePlugin: parsed.data.runtimePlugin ?? threadRecord.runtimePlugin ?? undefined,
          workspacePlugin: parsed.data.workspacePlugin ?? threadRecord.workspacePlugin ?? undefined,
        });
        return c.json({ ok: true, sessionId: result.sessionId });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to respawn agent";
        return c.json({ error: msg }, 500);
      }
    });

    // GET /api/chat/threads/:id/reconnect — reconnect to active agent SSE
    app.get("/api/chat/threads/:id/reconnect", async (c) => {
      const threadId = c.req.param("id");
      const thread = await store.getThread(threadId);
      if (!thread) {
        return c.json({ error: "Thread not found" }, 404);
      }

      const activeSession = agentManager.getActiveSession(threadId);
      if (!activeSession) {
        return c.json({ error: "No active agent for this thread" }, 404);
      }

      return c.json({
        sessionId: activeSession.sessionId,
        state: activeSession.state,
        taskId: activeSession.taskId,
        taskTitle: activeSession.taskTitle,
        isExecution: activeSession.isExecution,
        elapsed: activeSession.elapsed,
        toolCallCount: activeSession.toolCallCount,
        filesModified: activeSession.filesModified,
      });
    });

    // GET /api/chat/threads/:id/agent-status — poll agent execution status
    app.get("/api/chat/threads/:id/agent-status", async (c) => {
      const threadId = c.req.param("id");
      const activeSession = agentManager.getActiveSession(threadId);
      if (!activeSession) {
        return c.json({ active: false });
      }

      return c.json({
        active: true,
        sessionId: activeSession.sessionId,
        state: activeSession.state,
        taskId: activeSession.taskId,
        taskTitle: activeSession.taskTitle,
        isExecution: activeSession.isExecution,
        elapsed: activeSession.elapsed,
        toolCallCount: activeSession.toolCallCount,
        filesModified: activeSession.filesModified,
      });
    });

    // DELETE /api/chat/threads/:id/agent — kill the agent for a thread
    app.delete("/api/chat/threads/:id/agent", async (c) => {
      const threadId = c.req.param("id");
      try {
        await agentManager.kill(threadId);
        return c.json({ ok: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to kill agent";
        return c.json({ error: msg }, 500);
      }
    });
  }

  // POST /api/chat/threads/:id/classify — classify thread complexity
  app.post("/api/chat/threads/:id/classify", async (c) => {
    const threadId = c.req.param("id");
    const thread = (await store.getThread(threadId)) as { id: string; metadata?: Record<string, unknown> } | null;
    if (!thread) {
      return c.json({ error: "Thread not found" }, 404);
    }

    const body = await c.req.json();
    const parsed = classifySchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    let level: ComplexityLevel;
    let confidence: number;
    let reason: string;

    if (parsed.data.override) {
      level = parsed.data.override;
      confidence = 1.0;
      reason = "User override";
    } else {
      const result = classifyComplexity({ text: parsed.data.text });
      level = result.level;
      confidence = result.confidence;
      reason = result.reason;
    }

    // Store classification in thread metadata
    const existingMeta = (thread.metadata ?? {}) as Record<string, unknown>;
    await store.updateThread(threadId, {
      metadata: {
        ...existingMeta,
        complexity: level,
        complexityConfidence: confidence,
        complexityReason: reason,
      },
    });

    return c.json({ level, confidence, reason });
  });

  return app;
}
