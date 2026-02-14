import type { IDaemonRuntime } from "./runtime.js";
import type { Logger } from "./logger.js";
import type { MessageBufferEntry, IdleWatchdog } from "./utils.types.js";

// Re-export types for convenience
export type { MessageBufferEntry, IdleWatchdog } from "./utils.types.js";

/**
 * Kill a child process group if the process ID exists.
 */
export function killProcessGroup(
  runtime: IDaemonRuntime,
  processId: number | null,
): void {
  if (processId) {
    runtime.logger.info("Killing process group", { pid: processId });
    runtime.killChildProcessGroup(processId);
  }
}

/**
 * Creates a watchdog timer that fires when no activity is detected
 * within the given timeout. Call `reset()` on each activity event.
 */
export function createIdleWatchdog({
  timeoutMs,
  onTimeout,
  logger,
}: {
  timeoutMs: number;
  onTimeout: () => void | Promise<void>;
  logger?: Logger;
}): IdleWatchdog {
  let timer: NodeJS.Timeout | null = null;
  let fired = false;

  const clear = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const reset = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      fired = true;
      try {
        await onTimeout();
      } catch (error) {
        logger?.error("Idle watchdog onTimeout error", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }, timeoutMs);
  };

  const hasFired = () => fired;

  return { reset, clear, hasFired };
}

/** Promise-based delay */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parse newline-delimited JSON, skipping invalid lines */
export function parseJsonLines(data: string): unknown[] {
  return data
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((v): v is unknown => v !== null);
}

/** Redact sensitive fields from objects before logging */
export function sanitizeForLog(obj: unknown): unknown {
  if (typeof obj !== "object" || obj === null) return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForLog);

  const sensitiveKeys = new Set([
    "token",
    "api_key",
    "apiKey",
    "secret",
    "password",
    "authorization",
    "ANTHROPIC_API_KEY",
  ]);

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (sensitiveKeys.has(key)) {
      result[key] = "[REDACTED]";
    } else {
      result[key] = sanitizeForLog(value);
    }
  }
  return result;
}
