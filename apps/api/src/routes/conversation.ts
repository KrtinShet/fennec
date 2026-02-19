import { Hono } from "hono";
import { asc, eq, and } from "drizzle-orm";
import {
  threadTurn,
  conversationMessage,
  sessionSync,
  githubPr,
  githubCheckRun,
  thread as threadTable,
} from "@fennec/db";
import { broadcastThreadUpdate } from "@fennec/realtime";
import crypto from "node:crypto";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { getChannelManager } from "../lib/realtime";
import { handleError } from "../middleware/error-handler";
import * as conversationService from "../services/conversation";
import * as threadService from "../services/thread";
import * as threadStatusService from "../services/thread-status";
import * as projectService from "../services/project";

const router = new Hono<AuthEnv>();

// ═══════════════════════════════════════════════════════════════════════════
// Canonical conversation paths — new routes calling conversation service
// ═══════════════════════════════════════════════════════════════════════════

router.get("/projects/:projectId/conversations", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const data = await conversationService.getConversationsByProject({
      db,
      projectId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/projects/:projectId/conversations", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const body = await c.req.json();

    // Look up the workspace from the project
    const projectData = await projectService.getProjectById({ db, projectId });

    const data = await conversationService.createConversation({
      db,
      projectId,
      workspaceId: projectData.workspaceId,
      ...body,
    });

    // Fire-and-forget: notify the user about the new conversation
    const userId = c.get("userId");
    broadcastThreadUpdate(
      getChannelManager(),
      userId,
      data.id,
      { status: "created" },
      data.title ?? undefined,
    );

    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/projects/:projectId/conversations/:id", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const data = await conversationService.getConversationById({
      db,
      conversationId: id,
      projectId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/projects/:projectId/conversations/:id", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const body = await c.req.json();
    const data = await conversationService.updateConversation({
      db,
      conversationId: id,
      projectId,
      updates: body,
    });

    // Fire-and-forget: notify the user about the update
    const userId = c.get("userId");
    broadcastThreadUpdate(
      getChannelManager(),
      userId,
      id,
      body,
      data.title ?? undefined,
    );

    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/projects/:projectId/conversations/:id", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const data = await conversationService.deleteConversation({
      db,
      conversationId: id,
      projectId,
    });

    // Fire-and-forget: notify the user about deletion
    const userId = c.get("userId");
    broadcastThreadUpdate(
      getChannelManager(),
      userId,
      id,
      { status: "deleted" },
      data.title ?? undefined,
    );

    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/projects/:projectId/conversations/:id/archive", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const data = await conversationService.archiveConversation({
      db,
      conversationId: id,
      projectId,
    });

    // Fire-and-forget: notify the user about archival
    const userId = c.get("userId");
    broadcastThreadUpdate(
      getChannelManager(),
      userId,
      id,
      { status: "archived" },
      data.title ?? undefined,
    );

    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Conversation Messages ──────────────────────────────────────────────

router.get("/conversations/:conversationId/messages", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const data = await conversationService.getMessagesByConversation({
      db,
      conversationId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/conversations/:conversationId/messages", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const body = await c.req.json();
    const data = await conversationService.createConversationMessage({
      db,
      conversationId,
      role: "user",
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Conversation by ID (CLI-friendly, no project prefix) ──────────────

router.get("/conversations/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await conversationService.getConversationByIdOnly({
      db,
      conversationId: id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/conversations/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await conversationService.updateConversationByIdOnly({
      db,
      conversationId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Turns (still reference thread_turn table during migration) ─────────

router.get("/conversations/:conversationId/turns", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    // During migration, thread_turn.threadId still references threads.
    // Use conversationId as threadId since IDs map 1:1.
    const data = await db
      .select()
      .from(threadTurn)
      .where(eq(threadTurn.threadId, conversationId))
      .orderBy(asc(threadTurn.createdAt));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Dispatch / Complete / Stop / Reopen ────────────────────────────────
// These still delegate to threadStatusService during the migration window.
// The thread status machine operates on thread_turn and thread tables.

router.post("/conversations/:id/dispatch", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const { content, metadata } = body;

    if (!content || typeof content !== "string") {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "content is required",
          },
        },
        400,
      );
    }

    const userId = c.get("userId");
    const result = await threadStatusService.handleUserMessage({
      db,
      threadId: id,
      content,
      metadata,
      userId,
    });

    return c.json(
      {
        data: {
          message: result.message,
          turnId: result.turnId,
          queued: result.queued,
        },
      },
      201,
    );
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/conversations/:id/complete", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    await threadStatusService.completeThread({ db, threadId: id });
    return c.json({ data: { status: "complete" } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/conversations/:id/stop", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const result = await threadStatusService.stopThread({ db, threadId: id });
    return c.json({ data: result });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/conversations/:id/reopen", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    await threadStatusService.reopenThread({ db, threadId: id });
    return c.json({ data: { status: "awaiting_input" } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── GitHub PR / Check Run (still read from thread table during migration) ──

router.get("/conversations/:id/pr", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();

    const [row] = await db
      .select({
        prNumber: githubPr.prNumber,
        title: githubPr.title,
        state: githubPr.state,
        htmlUrl: githubPr.htmlUrl,
        draft: githubPr.draft,
        diffFilesChanged: threadTable.diffFilesChanged,
        diffInsertions: threadTable.diffInsertions,
        diffDeletions: threadTable.diffDeletions,
      })
      .from(githubPr)
      .leftJoin(threadTable, eq(githubPr.threadId, threadTable.id))
      .where(eq(githubPr.threadId, id))
      .limit(1);

    if (!row) {
      return c.json({ data: null });
    }

    return c.json({
      data: {
        prNumber: row.prNumber,
        title: row.title,
        state: row.state,
        htmlUrl: row.htmlUrl,
        draft: row.draft,
        diffStats:
          row.diffFilesChanged != null
            ? {
                filesChanged: row.diffFilesChanged,
                insertions: row.diffInsertions ?? 0,
                deletions: row.diffDeletions ?? 0,
              }
            : undefined,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/conversations/:conversationId/prs", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const data = await db
      .select()
      .from(githubPr)
      .where(eq(githubPr.threadId, conversationId));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/conversations/:conversationId/check-runs", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const data = await db
      .select()
      .from(githubCheckRun)
      .where(eq(githubCheckRun.threadId, conversationId));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Session Data Route ─────────────────────────────────────────────────

router.get("/projects/:projectId/conversations/:id/session", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    // During migration, session data lives on the thread row.
    // Read from thread for backward compat.
    const threadRow = await threadService.getThreadById({
      db,
      threadId: id,
      projectId,
    });
    const messages = await conversationService.getMessagesByConversation({
      db,
      conversationId: id,
    });

    return c.json({
      data: {
        sessionId: threadRow.sessionId,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
          createdAt: m.createdAt?.toISOString() ?? null,
          source: m.source,
        })),
        repositoryUrl: null,
        branch: null,
        agentConfig: {
          agentType: threadRow.agentType ?? "claude",
          agentModel: threadRow.agentModel ?? null,
        },
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Message Sync Route (conversation-based) ────────────────────────────

router.post("/conversations/:conversationId/messages/sync", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const userId = c.get("userId");
    const body = await c.req.json();

    const { messages, sessionId, commitSha } = body as {
      messages: { role: string; content: string; timestamp?: string }[];
      sessionId: string;
      commitSha?: string;
    };

    if (!Array.isArray(messages) || !sessionId) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "messages and sessionId required",
          },
        },
        400,
      );
    }

    // Verify conversation exists
    await conversationService.getConversationByIdOnly({
      db,
      conversationId,
    });

    // Deduplicate by timestamp + role + content hash
    let insertedCount = 0;

    for (const msg of messages) {
      const contentHash = crypto
        .createHash("sha256")
        .update(`${msg.role}:${msg.content}:${msg.timestamp ?? ""}`)
        .digest("hex")
        .slice(0, 32);

      const existing = await db
        .select({ id: conversationMessage.id })
        .from(conversationMessage)
        .where(
          and(
            eq(conversationMessage.conversationId, conversationId),
            eq(
              conversationMessage.agentSessionId,
              `${sessionId}:${contentHash}`,
            ),
          ),
        )
        .limit(1);

      if (existing.length > 0) continue;

      await db.insert(conversationMessage).values({
        conversationId,
        role: msg.role as "user" | "assistant" | "system",
        content: msg.content,
        source: "local",
        agentSessionId: `${sessionId}:${contentHash}`,
        createdAt: msg.timestamp ? new Date(msg.timestamp) : new Date(),
      });
      insertedCount++;
    }

    // Record sync event (sessionSync still references threadId during migration)
    await db.insert(sessionSync).values({
      threadId: conversationId,
      userId,
      direction: "upload",
      sessionId,
      commitSha: commitSha ?? null,
      messageCount: insertedCount,
    });

    // Broadcast sync_complete via WebSocket (keep thread: channel during migration)
    try {
      broadcastThreadUpdate(
        getChannelManager(),
        userId,
        conversationId,
        {
          type: "sync_complete",
          source: "local",
          messageCount: insertedCount,
          commitSha,
        },
        undefined,
      );
    } catch {
      // fire-and-forget
    }

    return c.json({
      data: {
        inserted: insertedCount,
        total: messages.length,
        duplicatesSkipped: messages.length - insertedCount,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post(
  "/projects/:projectId/conversations/:conversationId/messages/sync",
  async (c) => {
    try {
      const db = getDb();
      const { projectId, conversationId } = c.req.param();
      const userId = c.get("userId");
      const body = await c.req.json();

      const { messages, sessionId, commitSha } = body as {
        messages: { role: string; content: string; timestamp?: string }[];
        sessionId: string;
        commitSha?: string;
      };

      if (!Array.isArray(messages) || !sessionId) {
        return c.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "messages and sessionId required",
            },
          },
          400,
        );
      }

      // Verify conversation exists within the project
      await conversationService.getConversationById({
        db,
        conversationId,
        projectId,
      });

      // Deduplicate by timestamp + role + content hash
      let insertedCount = 0;

      for (const msg of messages) {
        const contentHash = crypto
          .createHash("sha256")
          .update(`${msg.role}:${msg.content}:${msg.timestamp ?? ""}`)
          .digest("hex")
          .slice(0, 32);

        const existing = await db
          .select({ id: conversationMessage.id })
          .from(conversationMessage)
          .where(
            and(
              eq(conversationMessage.conversationId, conversationId),
              eq(
                conversationMessage.agentSessionId,
                `${sessionId}:${contentHash}`,
              ),
            ),
          )
          .limit(1);

        if (existing.length > 0) continue;

        await db.insert(conversationMessage).values({
          conversationId,
          role: msg.role as "user" | "assistant" | "system",
          content: msg.content,
          source: "local",
          agentSessionId: `${sessionId}:${contentHash}`,
          createdAt: msg.timestamp ? new Date(msg.timestamp) : new Date(),
        });
        insertedCount++;
      }

      // Record sync event (sessionSync still references threadId during migration)
      await db.insert(sessionSync).values({
        threadId: conversationId,
        userId,
        direction: "upload",
        sessionId,
        commitSha: commitSha ?? null,
        messageCount: insertedCount,
      });

      // Broadcast sync_complete via WebSocket (keep thread: channel during migration)
      try {
        broadcastThreadUpdate(
          getChannelManager(),
          userId,
          conversationId,
          {
            type: "sync_complete",
            source: "local",
            messageCount: insertedCount,
            commitSha,
          },
          undefined,
        );
      } catch {
        // fire-and-forget
      }

      return c.json({
        data: {
          inserted: insertedCount,
          total: messages.length,
          duplicatesSkipped: messages.length - insertedCount,
        },
      });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

export default router;
