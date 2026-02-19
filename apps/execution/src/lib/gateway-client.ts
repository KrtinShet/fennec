import type { ExecutionRequest } from "@fennec/types";
import { TRACE_ID_HEADER } from "@fennec/utils";

// ─── Configuration ───────────────────────────────────────────────────────

const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://localhost:8890";
const REQUEST_TIMEOUT_MS = 10_000;

/** Read gateway secret at call time, not module load time. */
function getGatewaySecret(): string {
  return process.env.GATEWAY_SECRET ?? process.env.DAEMON_SECRET ?? "";
}

// Startup diagnostic — log whether the secret is available
console.log(
  `[gateway-client] GATEWAY_SECRET set: ${!!process.env.GATEWAY_SECRET}, DAEMON_SECRET set: ${!!process.env.DAEMON_SECRET}`,
);

// ─── Gateway Client ──────────────────────────────────────────────────────

/**
 * Send an execution request to the daemon gateway.
 */
export async function sendExecutionRequest(
  request: ExecutionRequest,
  options?: { traceId?: string },
): Promise<{ requestId: string; status: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Gateway-Token": getGatewaySecret(),
  };
  if (options?.traceId) {
    headers[TRACE_ID_HEADER] = options.traceId;
  }

  try {
    const response = await fetch(`${GATEWAY_URL}/execute`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.status === 429) {
      const body = (await response.json()) as {
        error: string;
        retryAfterMs: number;
      };
      throw new GatewayCapacityError(body.retryAfterMs);
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "Unknown error");
      throw new Error(`Gateway returned HTTP ${response.status}: ${text}`);
    }

    return (await response.json()) as { requestId: string; status: string };
  } catch (err) {
    clearTimeout(timeout);

    if (err instanceof GatewayCapacityError) throw err;

    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Gateway request timed out after ${REQUEST_TIMEOUT_MS}ms`,
      );
    }

    throw err;
  }
}

/**
 * Send a stop request to the daemon gateway.
 */
export async function sendStopRequest(params: {
  requestId: string;
  threadId: string;
  threadChatId: string;
}): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${GATEWAY_URL}/stop`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": getGatewaySecret(),
      },
      body: JSON.stringify(params),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const text = await response.text().catch(() => "Unknown error");
      throw new Error(`Gateway stop returned HTTP ${response.status}: ${text}`);
    }
  } catch (err) {
    clearTimeout(timeout);

    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Gateway stop request timed out after ${REQUEST_TIMEOUT_MS}ms`,
      );
    }

    throw err;
  }
}

/** Thrown when the gateway returns 429 CAPACITY_EXCEEDED. */
export class GatewayCapacityError extends Error {
  public readonly retryAfterMs: number;

  constructor(retryAfterMs: number) {
    super(`Gateway capacity exceeded, retry after ${retryAfterMs}ms`);
    this.name = "GatewayCapacityError";
    this.retryAfterMs = retryAfterMs;
  }
}
