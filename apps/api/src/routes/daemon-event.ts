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

/** Extract text from Claude CLI message content blocks. */
function extractTextContent(content: unknown[]): string {
  const parts: string[] = [];
  for (const block of content) {
    if (typeof block === "string") {
      parts.push(block);
    } else if (typeof block === "object" && block !== null && "type" in block) {
      const b = block as Record<string, unknown>;
      if (b.type === "text" && typeof b.text === "string") {
        parts.push(b.text);
      }
    }
  }
  return parts.join("");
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

    // Fire-and-forget: broadcast realtime events after DB commit
    try {
      const channelManager = getChannelManager();
      let sessionId: string | undefined;

      for (const msg of messages) {
        const m = msg as Record<string, unknown>;
        const type = m.type as string;

        // Extract session_id from messages that carry it
        if (!sessionId && typeof m.session_id === "string") {
          sessionId = m.session_id;
        }

        if (type === "assistant") {
          const message = m.message as {
            content: unknown[];
          };
          const text = extractTextContent(message.content);
          if (text) {
            broadcastAgentOutput(channelManager, threadId, text, "assistant", {
              sessionId: m.session_id as string | undefined,
              parentToolUseId: m.parent_tool_use_id as string | null,
            });
          }
        } else if (type === "user") {
          const message = m.message as {
            content: unknown[];
          };
          const text = extractTextContent(message.content);
          if (text) {
            broadcastAgentOutput(
              channelManager,
              threadId,
              text,
              "tool_result",
              {
                sessionId: m.session_id as string | undefined,
                parentToolUseId: m.parent_tool_use_id as string | null,
              },
            );
          }
        } else if (
          type === "result" ||
          type === "custom-stop" ||
          type === "custom-error"
        ) {
          const sid = sessionId ?? (m.session_id as string) ?? "";
          broadcastTurnComplete(channelManager, threadId, sid);

          const toStatus =
            type === "custom-error" || (m.is_error as boolean)
              ? "error"
              : "stopped";
          broadcastStatusChange(channelManager, threadId, "running", toStatus);
        }
        // Broadcast system init events (tools / MCP info) for UI awareness
        if (
          type === "system" &&
          (m as Record<string, unknown>).subtype === "init"
        ) {
          const tools = (m as Record<string, unknown>).tools;
          const mcpServers = (m as Record<string, unknown>).mcp_servers;
          if (tools || mcpServers) {
            broadcastAgentOutput(channelManager, threadId, "", "assistant", {
              sessionId: m.session_id as string | undefined,
              metadata: { event: "agent_init", tools, mcpServers },
            });
          }
        }
      }
    } catch (err) {
      console.error("[daemon-event] broadcast error (non-fatal):", err);
    }

    return c.json(result);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as daemonEventRoutes };
