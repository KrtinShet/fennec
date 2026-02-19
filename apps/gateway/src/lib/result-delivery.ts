import type { ExecutionEvent } from "@fennec/types";

// ─── Constants ───────────────────────────────────────────────────────────

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [1_000, 3_000, 9_000]; // exponential backoff
const MAX_BUFFERED_EVENTS = 50;
const DELIVERY_TIMEOUT_MS = 10_000;

// ─── Event Buffer (per session) ──────────────────────────────────────────

const eventBuffers = new Map<string, ExecutionEvent[]>();

/**
 * Deliver an execution event to the API server's callback URL.
 * Retries up to 3 times with exponential backoff (1s, 3s, 9s) on transient errors.
 * Buffers events in memory (up to 50 per session) if delivery fails.
 */
export async function deliverEvent(
  callbackUrl: string,
  token: string,
  event: ExecutionEvent,
): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);

      const response = await fetch(callbackUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(eventToCallbackBody(event)),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (response.ok) {
        // Flush any buffered events for this session
        await flushBuffer(event.requestId, callbackUrl, token);
        return;
      }

      // Transient server errors — retry
      if (response.status >= 500) {
        lastError = new Error(
          `HTTP ${response.status}: ${response.statusText}`,
        );
        if (attempt < MAX_RETRY_ATTEMPTS) {
          const delay =
            RETRY_DELAYS_MS[attempt - 1] ??
            RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
          await sleep(delay);
          continue;
        }
      }

      // Client error (4xx) — don't retry
      if (response.status >= 400 && response.status < 500) {
        console.error(
          `[result-delivery] Non-retryable error for requestId=${event.requestId}: HTTP ${response.status}`,
        );
        return;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      if (attempt < MAX_RETRY_ATTEMPTS) {
        const delay =
          RETRY_DELAYS_MS[attempt - 1] ??
          RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
        await sleep(delay);
        continue;
      }
    }
  }

  // All retries exhausted — buffer the event
  bufferEvent(event);
  console.error(
    `[result-delivery] Delivery failed after ${MAX_RETRY_ATTEMPTS} attempts for requestId=${event.requestId}, buffered. Last error: ${lastError?.message}`,
  );
}

/**
 * Convert an ExecutionEvent to the daemon-event callback body format
 * expected by the API server's POST /api/daemon-event endpoint.
 */
function eventToCallbackBody(event: ExecutionEvent): {
  threadId: string;
  threadChatId: string;
  messages: Array<Record<string, unknown>>;
} {
  // The API server expects { threadId, threadChatId, messages }.
  // We map execution events to the existing daemon message format for backward compat.
  // The threadChatId is derived from the requestId context.
  // E40-S04 will provide proper threadId/threadChatId mapping.
  return {
    threadId: "", // Will be set by E40-S04 when request context is available
    threadChatId: "",
    messages: [{ ...event }],
  };
}

/** Buffer an event for later delivery. */
function bufferEvent(event: ExecutionEvent): void {
  const requestId = event.requestId;
  let buffer = eventBuffers.get(requestId);

  if (!buffer) {
    buffer = [];
    eventBuffers.set(requestId, buffer);
  }

  if (buffer.length >= MAX_BUFFERED_EVENTS) {
    // Drop oldest event to make room
    buffer.shift();
  }

  buffer.push(event);
}

/** Flush buffered events for a session. */
async function flushBuffer(
  requestId: string,
  callbackUrl: string,
  token: string,
): Promise<void> {
  const buffer = eventBuffers.get(requestId);
  if (!buffer || buffer.length === 0) return;

  const events = [...buffer];
  eventBuffers.delete(requestId);

  for (const event of events) {
    try {
      const response = await fetch(callbackUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(eventToCallbackBody(event)),
      });

      if (!response.ok) {
        // Re-buffer remaining events on failure
        const remaining = events.slice(events.indexOf(event));
        for (const e of remaining) {
          bufferEvent(e);
        }
        return;
      }
    } catch {
      // Re-buffer remaining events
      const remaining = events.slice(events.indexOf(event));
      for (const e of remaining) {
        bufferEvent(e);
      }
      return;
    }
  }
}

/** Clear the buffer for a request (call on session cleanup). */
export function clearBuffer(requestId: string): void {
  eventBuffers.delete(requestId);
}

/** Get the number of buffered events for a request (for testing). */
export function getBufferedCount(requestId: string): number {
  return eventBuffers.get(requestId)?.length ?? 0;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
