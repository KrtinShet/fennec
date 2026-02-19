import { Hono } from "hono";
import { z } from "zod";
import crypto from "node:crypto";
import { AppError } from "../lib/errors";
import { getTraceId, generateTraceId, TRACE_ID_HEADER } from "@fennec/utils";

// NOTE: The execution engine validates daemon tokens via static DAEMON_SECRET
// and forwards to the API server which performs full unified token validation.
// Full unified validation here would require a DB connection from the execution engine.

/**
 * Daemon event routes for the execution engine.
 * Authenticates the daemon token and proxies to the API server's
 * daemon-event service which handles message persistence, status
 * updates, cost tracking, and cascade logic.
 */
const router = new Hono();

const API_URL = process.env.API_URL ?? "http://localhost:8889/api";

const DaemonEventBodySchema = z.object({
  threadId: z.string(),
  threadChatId: z.string(),
  messages: z.array(z.record(z.unknown())),
  timezone: z.string().default("UTC"),
  messageId: z.string().optional(),
});

/** Constant-time string comparison to prevent timing attacks. */
function timingSafeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/** Extract daemon token from request headers.
 *  Primary: Authorization: Bearer <token>
 *  Legacy fallback: X-Daemon-Token header */
function extractDaemonToken(headers: Headers): string | null {
  const authHeader = headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  const legacyToken = headers.get("X-Daemon-Token");
  if (legacyToken) return legacyToken;

  return null;
}

router.post("/daemon-event", async (c) => {
  try {
    // Authenticate via daemon token
    const daemonSecret = process.env.DAEMON_SECRET;
    if (!daemonSecret) {
      console.error("DAEMON_SECRET env var is not set");
      throw new AppError(500, "Server misconfiguration", "SERVER_ERROR");
    }

    const token = extractDaemonToken(c.req.raw.headers);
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

    // Propagate or generate trace ID
    const traceId = getTraceId(c.req.raw.headers) ?? generateTraceId();
    console.log(
      JSON.stringify({
        level: "info",
        process: "execution-engine",
        event: "daemon_event_received",
        traceId,
        threadId: parseResult.data.threadId,
        timestamp: new Date().toISOString(),
      }),
    );

    // Forward the validated request to the API server's daemon-event endpoint.
    // The API server has the full daemon-event service with all dependencies
    // (cost tracking, thread-status machine, task cascade, telegram delivery).
    const forwardResponse = await fetch(`${API_URL}/daemon-event`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        [TRACE_ID_HEADER]: traceId,
      },
      body: JSON.stringify(parseResult.data),
    });

    if (!forwardResponse.ok) {
      const text = await forwardResponse.text().catch(() => "Unknown error");
      console.error(
        `[daemon-event] API server returned HTTP ${forwardResponse.status}: ${text}`,
      );
      throw new AppError(
        502,
        `API server error: ${forwardResponse.status}`,
        "UPSTREAM_ERROR",
      );
    }

    const result = await forwardResponse.json();
    return c.json(result);
  } catch (err) {
    if (err instanceof AppError) {
      return c.json(
        { error: { code: err.code, message: err.message } },
        err.statusCode as 400 | 401 | 500 | 502,
      );
    }
    console.error("[daemon-event] Unhandled error:", err);
    return c.json(
      { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      500,
    );
  }
});

export { router as daemonEventRoutes };
