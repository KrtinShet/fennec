import { Hono } from "hono";
import { asc, eq, and } from "drizzle-orm";
import {
  threadTurn,
  threadMessage,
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
import * as threadService from "../services/thread";
import * as threadStatusService from "../services/thread-status";
import * as projectService from "../services/project";

const router = new Hono<AuthEnv>();

router.get("/projects/:projectId/threads", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const data = await threadService.getThreadsByProject({ db, projectId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/projects/:projectId/threads", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const body = await c.req.json();

    // Look up the workspace from the project
    const projectData = await projectService.getProjectById({ db, projectId });

    const data = await threadService.createThread({
      db,
      projectId,
      workspaceId: projectData.workspaceId,
      ...body,
    });

    // Fire-and-forget: notify the user about the new thread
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

router.get("/projects/:projectId/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const data = await threadService.getThreadById({
      db,
      threadId: id,
      projectId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/projects/:projectId/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const body = await c.req.json();
    const data = await threadService.updateThread({
      db,
      threadId: id,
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

router.delete("/projects/:projectId/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const data = await threadService.deleteThread({
      db,
      threadId: id,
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

router.post("/projects/:projectId/threads/:id/archive", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const data = await threadService.archiveThread({
      db,
      threadId: id,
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

router.get("/threads/:threadId/messages", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const data = await threadService.getMessagesByThread({ db, threadId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/threads/:threadId/messages", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const body = await c.req.json();
    const data = await threadService.createMessage({
      db,
      threadId,
      role: "user",
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/threads/:threadId/turns", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const data = await db
      .select()
      .from(threadTurn)
      .where(eq(threadTurn.threadId, threadId))
      .orderBy(asc(threadTurn.createdAt));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

/**
 * POST /threads/:id/dispatch
 * Send a message to the thread and dispatch to agent (or queue if working).
 */
router.post("/threads/:id/dispatch", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const { content, metadata } = body;

    if (!content || typeof content !== "string") {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "content is required" } },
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

/**
 * POST /threads/:id/complete
 * Explicitly mark a thread as complete.
 */
router.post("/threads/:id/complete", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    await threadStatusService.completeThread({ db, threadId: id });
    return c.json({ data: { status: "complete" } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

/**
 * POST /threads/:id/stop
 * Stop a working thread's agent and transition to awaiting_input.
 */
router.post("/threads/:id/stop", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const result = await threadStatusService.stopThread({ db, threadId: id });
    return c.json({ data: result });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

/**
 * POST /threads/:id/reopen
 * Reopen a completed thread.
 */
router.post("/threads/:id/reopen", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    await threadStatusService.reopenThread({ db, threadId: id });
    return c.json({ data: { status: "awaiting_input" } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── GitHub PR / Check Run Routes (Phase 3) ──────────────────────────────

router.get("/threads/:id/pr", async (c) => {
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

router.get("/threads/:threadId/prs", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const data = await db
      .select()
      .from(githubPr)
      .where(eq(githubPr.threadId, threadId));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/threads/:threadId/check-runs", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const data = await db
      .select()
      .from(githubCheckRun)
      .where(eq(githubCheckRun.threadId, threadId));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Lock Routes (E12-S01) ───────────────────────────────────────────────

router.post("/threads/:id/lock", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    const data = await threadService.acquireLock({ db, threadId: id, userId });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/threads/:id/lock", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    await threadService.releaseLock({ db, threadId: id, userId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/projects/:projectId/threads/:id/lock", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const threadRow = await threadService.getThreadById({
      db,
      threadId: id,
      projectId,
    });
    const locked = threadService.isThreadLocked(threadRow);
    const expiresAt = threadRow.lockedAt
      ? new Date(
          threadRow.lockedAt.getTime() + 24 * 60 * 60 * 1000,
        ).toISOString()
      : null;
    return c.json({
      data: {
        locked,
        lockedBy: locked ? threadRow.lockedBy : null,
        lockType: locked ? threadRow.lockType : null,
        lockedAt:
          locked && threadRow.lockedAt
            ? threadRow.lockedAt.toISOString()
            : null,
        expiresAt: locked ? expiresAt : null,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── CLI-friendly routes (no projectId prefix) ──────────────────────

router.get("/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await threadService.getThreadByIdOnly({ db, threadId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await threadService.updateThreadByIdOnly({
      db,
      threadId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/threads/:id/lock", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const threadRow = await threadService.getThreadByIdOnly({
      db,
      threadId: id,
    });
    const locked = threadService.isThreadLocked(threadRow);
    const expiresAt = threadRow.lockedAt
      ? new Date(
          threadRow.lockedAt.getTime() + 24 * 60 * 60 * 1000,
        ).toISOString()
      : null;
    return c.json({
      data: {
        locked,
        lockedBy: locked ? threadRow.lockedBy : null,
        lockType: locked ? threadRow.lockType : null,
        lockedAt:
          locked && threadRow.lockedAt
            ? threadRow.lockedAt.toISOString()
            : null,
        expiresAt: locked ? expiresAt : null,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/threads/:threadId/messages/sync", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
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

    // Verify thread exists
    await threadService.getThreadByIdOnly({ db, threadId });

    // Deduplicate by timestamp + role + content hash
    let insertedCount = 0;

    for (const msg of messages) {
      const contentHash = crypto
        .createHash("sha256")
        .update(`${msg.role}:${msg.content}:${msg.timestamp ?? ""}`)
        .digest("hex")
        .slice(0, 32);

      const existing = await db
        .select({ id: threadMessage.id })
        .from(threadMessage)
        .where(
          and(
            eq(threadMessage.threadId, threadId),
            eq(threadMessage.agentSessionId, `${sessionId}:${contentHash}`),
          ),
        )
        .limit(1);

      if (existing.length > 0) continue;

      await db.insert(threadMessage).values({
        threadId,
        role: msg.role as "user" | "assistant" | "system",
        content: msg.content,
        source: "local",
        agentSessionId: `${sessionId}:${contentHash}`,
        createdAt: msg.timestamp ? new Date(msg.timestamp) : new Date(),
      });
      insertedCount++;
    }

    // Record sync event
    await db.insert(sessionSync).values({
      threadId,
      userId,
      direction: "upload",
      sessionId,
      commitSha: commitSha ?? null,
      messageCount: insertedCount,
    });

    // Broadcast sync_complete via WebSocket
    try {
      broadcastThreadUpdate(
        getChannelManager(),
        userId,
        threadId,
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

// ─── Session Data Route (E12-S05) ────────────────────────────────────────

router.get("/projects/:projectId/threads/:id/session", async (c) => {
  try {
    const db = getDb();
    const { projectId, id } = c.req.param();
    const threadRow = await threadService.getThreadById({
      db,
      threadId: id,
      projectId,
    });
    const messages = await threadService.getMessagesByThread({
      db,
      threadId: id,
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
        repositoryUrl: null, // TODO: resolve from project/repo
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

// ─── Transcript Sync Route (E12-S05) ─────────────────────────────────────

router.post(
  "/projects/:projectId/threads/:threadId/messages/sync",
  async (c) => {
    try {
      const db = getDb();
      const { projectId, threadId } = c.req.param();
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

      // Verify thread exists
      await threadService.getThreadById({ db, threadId, projectId });

      // Deduplicate by timestamp + role + content hash
      let insertedCount = 0;

      for (const msg of messages) {
        const contentHash = crypto
          .createHash("sha256")
          .update(`${msg.role}:${msg.content}:${msg.timestamp ?? ""}`)
          .digest("hex")
          .slice(0, 32);

        // Check for existing message with same dedup key
        const existing = await db
          .select({ id: threadMessage.id })
          .from(threadMessage)
          .where(
            and(
              eq(threadMessage.threadId, threadId),
              eq(threadMessage.agentSessionId, `${sessionId}:${contentHash}`),
            ),
          )
          .limit(1);

        if (existing.length > 0) continue;

        await db.insert(threadMessage).values({
          threadId,
          role: msg.role as "user" | "assistant" | "system",
          content: msg.content,
          source: "local",
          agentSessionId: `${sessionId}:${contentHash}`,
          createdAt: msg.timestamp ? new Date(msg.timestamp) : new Date(),
        });
        insertedCount++;
      }

      // Record sync event
      await db.insert(sessionSync).values({
        threadId,
        userId,
        direction: "upload",
        sessionId,
        commitSha: commitSha ?? null,
        messageCount: insertedCount,
      });

      // Broadcast sync_complete via WebSocket
      try {
        broadcastThreadUpdate(
          getChannelManager(),
          userId,
          threadId,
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
