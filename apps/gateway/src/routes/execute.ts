import type { Context } from "hono";
import { z } from "zod";
import { validateGatewayToken } from "../lib/auth";
import { getProcessManager } from "../lib/process-manager";
import { deliverEvent } from "../lib/result-delivery";
import type { ExecutionRequest, ExecutionEventError } from "@fennec/types";

// ─── Zod Schema for ExecutionRequest Validation ──────────────────────────

const ExecutionRequestSchema = z.object({
  requestId: z.string().min(1),
  threadId: z.string().min(1),
  turnId: z.string().nullable(),
  taskId: z.string().nullable(),
  workspaceId: z.string().min(1),
  sandboxId: z.string().min(1),
  sessionId: z.string().nullable(),
  model: z.enum(["sonnet", "opus", "haiku"]),
  systemPrompt: z.string(),
  userMessage: z.string().min(1),
  permissionMode: z.enum(["allowAll", "plan"]),
  mcpConfig: z.record(z.unknown()).nullable(),
  envVars: z.record(z.string()),
  resumeSession: z.boolean(),
});

export async function executeRoute(c: Context) {
  // ─── Auth ────────────────────────────────────────────────────────────
  const token = c.req.header("X-Gateway-Token") ?? null;
  if (!validateGatewayToken(token)) {
    return c.json(
      { error: "UNAUTHORIZED", message: "Invalid or missing gateway token" },
      401,
    );
  }

  // ─── Parse & Validate ────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { error: "INVALID_BODY", message: "Request body must be valid JSON" },
      400,
    );
  }

  const parseResult = ExecutionRequestSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json(
      { error: "VALIDATION_ERROR", message: parseResult.error.message },
      400,
    );
  }

  const request: ExecutionRequest = parseResult.data;

  // ─── Deduplication ───────────────────────────────────────────────────
  const pm = getProcessManager();
  if (pm.hasSession(request.requestId)) {
    return c.json({
      requestId: request.requestId,
      status: "accepted",
      duplicate: true,
    });
  }

  // ─── Capacity Check ─────────────────────────────────────────────────
  if (!pm.hasCapacity()) {
    return c.json(
      { error: "CAPACITY_EXCEEDED" as const, retryAfterMs: 5000 },
      429,
    );
  }

  // ─── Register Session ────────────────────────────────────────────────
  pm.registerSession(request);

  // ─── Async Execution (non-blocking) ──────────────────────────────────
  // Process spawning is handled asynchronously by E40-S04.
  // For now, register the session and deliver a placeholder error event
  // if no process manager spawn logic is wired yet.
  // The actual spawn will be: processManager.spawn(request) -> streams events -> deliverEvent()
  void handleExecution(request).catch((err) => {
    console.error(`[gateway] Execution error for ${request.requestId}:`, err);
  });

  return c.json({ requestId: request.requestId, status: "accepted" });
}

/**
 * Async execution handler. In E40-S04, this will spawn the Claude CLI process
 * and stream events back. For now, it serves as the stub entry point.
 */
async function handleExecution(request: ExecutionRequest): Promise<void> {
  const pm = getProcessManager();

  try {
    // E40-S04 will implement:
    // 1. Connect to sandbox (docker exec / E2B API)
    // 2. Spawn Claude CLI process
    // 3. Parse stdout stream into ExecutionEvents
    // 4. deliverEvent() each event back to the API server's callbackUrl

    // For now, this is a placeholder. The process manager tracks the session
    // but no actual process is spawned until E40-S04.
    console.log(
      `[gateway] Execution registered for requestId=${request.requestId} threadId=${request.threadId} (process spawn pending E40-S04)`,
    );
  } catch (err) {
    // Deliver error event to API server
    const callbackUrl =
      process.env.API_CALLBACK_URL ?? "http://localhost:8889/api/daemon-event";
    const callbackToken = process.env.DAEMON_SECRET ?? "";

    const errorEvent: ExecutionEventError = {
      type: "error",
      requestId: request.requestId,
      errorCode: "AGENT_SPAWN_FAILED",
      errorMessage: err instanceof Error ? err.message : "Unknown spawn error",
      timestamp: new Date().toISOString(),
    };

    await deliverEvent(callbackUrl, callbackToken, errorEvent).catch(
      (deliveryErr) => {
        console.error(`[gateway] Failed to deliver error event:`, deliveryErr);
      },
    );
  } finally {
    // Session cleanup will be handled by E40-S04's process lifecycle.
    // For now we keep the session registered until explicitly removed.
  }
}
