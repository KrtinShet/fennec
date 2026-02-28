import type { DaemonClient } from "./types.js";
import { createFennecProxy } from "./proxy.js";

/**
 * Maximum time (ms) a code execution is allowed to run before being aborted.
 */
const EXECUTION_TIMEOUT_MS = 30_000;

/**
 * Execute user-provided code against the Fennec proxy API.
 *
 * The code string is treated as an async function body with `fennec` and
 * `console` in scope. The last expression (or explicit `return`) becomes
 * the result.
 *
 * Returns a JSON-formatted string of the result, or captured console output,
 * or an error message prefixed with "Error:".
 */
export async function executeCode(code: string, client: DaemonClient): Promise<string> {
  const fennec = createFennecProxy(client);
  const logs: string[] = [];

  const capture =
    (level: string) =>
    (...args: unknown[]) => {
      const line = args
        .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
        .join(" ");
      logs.push(level === "log" ? line : `[${level}] ${line}`);
    };

  const consoleMock = {
    log: capture("log"),
    warn: capture("warn"),
    error: capture("error"),
  };

  // AsyncFunction constructor: parameter names, then body
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
    ...args: string[]
  ) => (...args: unknown[]) => Promise<unknown>;

  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const fn = new AsyncFunction("fennec", "console", code);

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error("Execution timed out after 30 seconds")),
        EXECUTION_TIMEOUT_MS,
      );
    });

    const result = await Promise.race([fn(fennec, consoleMock), timeoutPromise]);

    if (result !== undefined) {
      return JSON.stringify(result, null, 2);
    }

    if (logs.length > 0) {
      return logs.join("\n");
    }

    return "OK";
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      err.message.includes("Execution timed out after 30 seconds")
    ) {
      return "Error: Execution timed out after 30 seconds. Reduce the work or break it into smaller steps.";
    }

    if (err instanceof Error) {
      return `Error: ${err.message}`;
    }

    return `Error: ${String(err)}`;
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
