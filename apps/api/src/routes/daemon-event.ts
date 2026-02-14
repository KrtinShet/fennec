import { Hono } from "hono";
import { z } from "zod";
import crypto from "node:crypto";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { AppError } from "../lib/errors";
import * as daemonEventService from "../services/daemon-event";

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
});

/** Constant-time string comparison to prevent timing attacks */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Still do a comparison to maintain constant time
    crypto.timingSafeEqual(Buffer.from(a), Buffer.from(a));
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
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
    const result = await daemonEventService.handleDaemonEvent({
      db,
      body: parseResult.data as any,
    });

    return c.json(result);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as daemonEventRoutes };
