import { Hono } from "hono";
import { z } from "zod";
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
import { SpanName, SpanAttr } from "@fennec/types";
import { tracer } from "../lib/telemetry";
import { SpanStatusCode, context, propagation } from "@opentelemetry/api";
import { recordTokenCost } from "../services/cost-attribution";
import {
  validateToken,
  refreshDaemonToken,
  TokenInvalidError,
  TokenExpiredError,
  TokenRevokedError,
} from "@fennec/auth";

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
  traceparent: z.string().optional(),
});

/** Extract daemon token from request headers.
 *  Primary: Authorization: Bearer <token>
 *  Legacy fallback: X-Daemon-Token header (to be removed in future) */
function extractDaemonToken(headers: Headers): string | null {
  const authHeader = headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  // Legacy fallback — will be removed once all daemons are upgraded
  const legacyToken = headers.get("X-Daemon-Token");
  if (legacyToken) return legacyToken;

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

      case "tool_use": {
        const toolSpan = tracer.startSpan(SpanName.TOOL_CALL);
        toolSpan.setAttribute(SpanAttr.TOOL_NAME, event.name);
        toolSpan.setAttribute(SpanAttr.TOOL_USE_ID, event.id);
        toolSpan.setAttribute(SpanAttr.THREAD_ID, threadId);
        toolSpan.setStatus({ code: SpanStatusCode.OK });
        toolSpan.end();

        broadcastAgentOutput(
          channelManager,
          threadId,
          `Tool call: ${event.name}`,
          "tool_use",
          { sessionId: event.sessionId },
        );
        break;
      }

      case "tool_result": {
        const resultSpan = tracer.startSpan(SpanName.TOOL_RESULT);
        resultSpan.setAttribute(SpanAttr.TOOL_USE_ID, event.toolUseId);
        resultSpan.setAttribute(SpanAttr.TOOL_IS_ERROR, event.isError);
        resultSpan.setAttribute(SpanAttr.THREAD_ID, threadId);
        resultSpan.setStatus({
          code: event.isError ? SpanStatusCode.ERROR : SpanStatusCode.OK,
        });
        resultSpan.end();

        broadcastAgentOutput(
          channelManager,
          threadId,
          event.content,
          "tool_result",
          {},
        );
        break;
      }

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
    const db = getDb();

    // Authenticate via unified daemon token system
    const rawToken = extractDaemonToken(c.req.raw.headers);
    if (!rawToken) {
      throw new AppError(401, "Missing daemon token", "DAEMON_TOKEN_MISSING");
    }

    let tokenMeta;
    try {
      tokenMeta = await validateToken(db, rawToken);
    } catch (err) {
      if (err instanceof TokenExpiredError) {
        throw new AppError(401, "Daemon token expired", "DAEMON_TOKEN_EXPIRED");
      }
      if (err instanceof TokenRevokedError) {
        throw new AppError(401, "Daemon token revoked", "DAEMON_TOKEN_REVOKED");
      }
      if (err instanceof TokenInvalidError) {
        // Legacy fallback: try static DAEMON_SECRET for backward compat
        const daemonSecret = process.env.DAEMON_SECRET;
        if (daemonSecret && rawToken === daemonSecret) {
          tokenMeta = null; // static token — no metadata
        } else {
          throw new AppError(
            401,
            "Invalid daemon token",
            "DAEMON_TOKEN_INVALID",
          );
        }
      } else {
        throw err;
      }
    }

    // Verify it's a daemon-type token (skip for legacy static tokens)
    if (tokenMeta && tokenMeta.type !== "daemon") {
      throw new AppError(
        401,
        "Token is not a daemon token",
        "DAEMON_TOKEN_INVALID",
      );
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

    const { threadId, messages, messageId, traceparent } = parseResult.data;

    // Extract trace context from traceparent if present
    if (traceparent) {
      const carrier = { traceparent };
      const extractedCtx = propagation.extract(context.active(), carrier);
      // Set the extracted context as active for downstream spans
      context.with(extractedCtx, () => {});
    }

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

    // Fire-and-forget: broadcast via protocol events + record cost attribution
    try {
      const protocolEvents = normalizeMessagesToProtocolEvents(messages);
      broadcastProtocolEvents(threadId, protocolEvents);

      // Record cost from cost_report protocol events
      for (const event of protocolEvents) {
        if (event.type === "cost_report") {
          void recordTokenCost({
            db,
            threadId,
            model: event.model,
            inputTokens: event.inputTokens,
            outputTokens: event.outputTokens,
            cacheReadTokens: event.cacheReadTokens,
          }).catch((costErr) => {
            console.error(
              "[daemon-event] cost attribution error (non-fatal):",
              costErr,
            );
          });
        }
      }
    } catch (err) {
      console.error("[daemon-event] broadcast error (non-fatal):", err);
    }

    // Proactively refresh daemon token if TTL < 60s remaining
    if (tokenMeta) {
      const remainingMs = tokenMeta.expiresAt.getTime() - Date.now();
      if (remainingMs < 60_000) {
        try {
          const newToken = await refreshDaemonToken(db, tokenMeta);
          c.header("X-Daemon-Token-Refresh", newToken);
        } catch (refreshErr) {
          console.error(
            "[daemon-event] Token refresh failed (non-fatal):",
            refreshErr,
          );
        }
      }
    }

    return c.json(result);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as daemonEventRoutes };
