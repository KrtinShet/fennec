import { Hono } from "hono";
import { z } from "zod";
import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { AppError } from "../lib/errors";
import * as daemonEventService from "../services/daemon-event";
import { getChannelManager } from "../lib/realtime";
import {
  broadcastAgentOutput,
  broadcastStatusChange,
  broadcastTurnComplete,
} from "@fennec/realtime";
import { normalizeClaudeOutput } from "@fennec/daemon/protocol";
import type { ProtocolEvent } from "@fennec/types";

/**
 * Daemon event routes.
 * These routes use daemon token authentication (not user session auth)
 * and are called by the daemon process to deliver agent messages.
 */
const router = new Hono();

const DaemonEventBodySchema = z.object({
  threadId: z.string(),
  threadChatId: z.string(),
  messages: z.array(z.record(z.unknown())),
  timezone: z.string().default("UTC"),
  messageId: z.string().optional(),
});

/** Constant-time string comparison to prevent timing attacks.
 *  Hashes both inputs with SHA-256 first so the comparison
 *  always operates on fixed-length (32-byte) buffers —
 *  no length information is leaked. */
function timingSafeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/** Extract daemon token from request headers */
function getDaemonToken(headers: Headers): string | null {
  // Check X-Daemon-Token header first (primary)
  const daemonToken = headers.get("X-Daemon-Token");
  if (daemonToken) return daemonToken;

  // Fall back to Authorization Bearer
  const authHeader = headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  return null;
}

/**
 * Normalize raw messages to ProtocolEvents for broadcasting.
 * Converts Claude stream-json messages to the canonical protocol format.
 */
function normalizeMessagesToProtocolEvents(
  messages: Record<string, unknown>[],
): ProtocolEvent[] {
  const events: ProtocolEvent[] = [];
  for (const msg of messages) {
    const normalized = normalizeClaudeOutput(JSON.stringify(msg));
    if (normalized) {
      events.push(...normalized);
    }
  }
  return events;
}

/**
 * Broadcast protocol events via WebSocket.
 * Translates ProtocolEvents to the realtime broadcast format.
 */
function broadcastProtocolEvents(
  threadId: string,
  events: ProtocolEvent[],
): void {
  const channelManager = getChannelManager();
  let sessionId: string | undefined;

  for (const event of events) {
    // Extract session ID from events that carry it
    if (!sessionId && "sessionId" in event && event.sessionId) {
      sessionId = event.sessionId;
    }

    switch (event.type) {
      case "text_delta":
        broadcastAgentOutput(
          channelManager,
          threadId,
          event.content,
          "assistant",
          { sessionId: event.sessionId },
        );
        break;

      case "tool_use":
        broadcastAgentOutput(
          channelManager,
          threadId,
          `Tool call: ${event.name}`,
          "tool_use",
          { sessionId: event.sessionId },
        );
        break;

      case "tool_result":
        broadcastAgentOutput(
          channelManager,
          threadId,
          event.content,
          "tool_result",
          {},
        );
        break;

      case "status_change": {
        broadcastStatusChange(
          channelManager,
          threadId,
          event.fromStatus,
          event.toStatus,
        );

        // Terminal status changes also trigger turn complete
        if (
          event.toStatus === "complete" ||
          event.toStatus === "stopped" ||
          event.toStatus === "failed" ||
          event.toStatus === "error"
        ) {
          const sid = event.sessionId ?? sessionId ?? "";
          broadcastTurnComplete(channelManager, threadId, sid);
        }
        break;
      }

      case "error":
        broadcastStatusChange(channelManager, threadId, "running", "error");
        break;

      // cost_report events don't need broadcasting
      case "cost_report":
        break;
    }
  }
}

router.post("/daemon-event", async (c) => {
  try {
    // Authenticate via daemon token
    const daemonSecret = process.env.DAEMON_SECRET;
    if (!daemonSecret) {
      console.error("DAEMON_SECRET env var is not set");
      throw new AppError(500, "Server misconfiguration", "SERVER_ERROR");
    }

    const token = getDaemonToken(c.req.raw.headers);
    if (!token) {
      throw new AppError(401, "Missing daemon token", "UNAUTHORIZED");
    }

    if (!timingSafeEqual(token, daemonSecret)) {
      throw new AppError(401, "Invalid daemon token", "UNAUTHORIZED");
    }

    // Parse and validate body
    const rawBody = await c.req.json();
    const parseResult = DaemonEventBodySchema.safeParse(rawBody);
    if (!parseResult.success) {
      throw new AppError(
        400,
        `Invalid request body: ${parseResult.error.message}`,
        "VALIDATION_ERROR",
      );
    }

    const db = getDb();
    const { threadId, messages, messageId } = parseResult.data;

    // Idempotency check: if messageId is provided, skip if already processed
    if (messageId) {
      const fiveMinutesAgo = new Date(Date.now() - 300_000);
      const existingMsg = await db.execute(
        sql`SELECT id FROM thread_message
            WHERE thread_id = ${threadId}
              AND created_at >= ${fiveMinutesAgo}
              AND metadata @> ${JSON.stringify({ messageId })}::jsonb
            LIMIT 1`,
      );

      const rows = existingMsg as unknown as Array<Record<string, unknown>>;
      if (rows && rows.length > 0) {
        return c.json({
          success: true,
          insertedCount: 0,
          duplicate: true,
        });
      }
    }

    const result = await daemonEventService.handleDaemonEvent({
      db,
      body: parseResult.data as any,
    });

    // Fire-and-forget: broadcast via protocol events
    try {
      const protocolEvents = normalizeMessagesToProtocolEvents(messages);
      broadcastProtocolEvents(threadId, protocolEvents);
    } catch (err) {
      console.error("[daemon-event] broadcast error (non-fatal):", err);
    }

    return c.json(result);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as daemonEventRoutes };
