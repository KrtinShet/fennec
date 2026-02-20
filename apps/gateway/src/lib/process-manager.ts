import { spawn as cpSpawn } from "node:child_process";
import type {
  ExecutionRequest,
  ExecutionEvent,
  ExecutionEventTurnStarted,
  ExecutionEventTurnComplete,
  ExecutionEventError,
} from "@fennec/types";
import { deliverEvent, clearBuffer } from "./result-delivery";

// ─── Types ──────────────────────────────────────────────────────────────

export interface AgentSession {
  sessionId: string;
  requestId: string;
  threadId: string;
  threadChatId: string;
  pid: number;
  status: "running" | "complete" | "failed";
  startedAt: Date;
  lastActivity: Date;
  callbackUrl: string;
  callbackToken: string;
}

// ─── Constants ──────────────────────────────────────────────────────────

const DEFAULT_MAX_SESSIONS = 10;
const DEFAULT_IDLE_TIMEOUT_MS = 300_000; // 5 minutes
const CLEANUP_INTERVAL_MS = 60_000; // 60 seconds
const SIGKILL_DELAY_MS = 5_000;
const DRAIN_TIMEOUT_MS = 30_000;
const SESSION_REMOVAL_DELAY_MS = 30_000;

// ─── ProcessManager ─────────────────────────────────────────────────────

export class ProcessManager {
  private sessions = new Map<string, AgentSession>();
  private processes = new Map<string, ReturnType<typeof cpSpawn>>();
  private _maxSessions: number;
  private idleTimeoutMs: number;
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;
  private draining = false;

  constructor(opts?: { maxSessions?: number; idleTimeoutMs?: number }) {
    this._maxSessions =
      opts?.maxSessions ??
      parseInt(
        process.env.GATEWAY_MAX_SESSIONS ?? String(DEFAULT_MAX_SESSIONS),
        10,
      );
    this.idleTimeoutMs = opts?.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  }

  // ─── Accessors ──────────────────────────────────────────────────────

  get activeSessions(): number {
    let count = 0;
    for (const session of this.sessions.values()) {
      if (session.status === "running") count++;
    }
    return count;
  }

  getActiveSessions(): number {
    return this.activeSessions;
  }

  getMaxSessions(): number {
    return this._maxSessions;
  }

  getSession(sessionId: string): AgentSession | undefined {
    return this.sessions.get(sessionId);
  }

  hasCapacity(): boolean {
    return this.activeSessions < this._maxSessions;
  }

  hasSession(requestId: string): boolean {
    return this.sessions.has(requestId);
  }

  isDraining(): boolean {
    return this.draining;
  }

  // ─── Session Registration ───────────────────────────────────────────

  registerSession(request: ExecutionRequest): boolean {
    if (this.sessions.has(request.requestId)) {
      return false;
    }
    // Session is pre-registered before spawn — pid will be updated once process starts
    this.sessions.set(request.requestId, {
      sessionId: request.sessionId ?? request.requestId,
      requestId: request.requestId,
      threadId: request.threadId,
      threadChatId: request.turnId ?? request.taskId ?? request.requestId,
      pid: -1,
      status: "running",
      startedAt: new Date(),
      lastActivity: new Date(),
      callbackUrl:
        process.env.API_CALLBACK_URL ??
        "http://localhost:8889/api/daemon-event",
      callbackToken: process.env.DAEMON_SECRET ?? "",
    });
    return true;
  }

  // ─── Process Spawning ───────────────────────────────────────────────

  async spawn(request: ExecutionRequest): Promise<string> {
    const sessionId = request.sessionId ?? request.requestId;
    const session = this.sessions.get(request.requestId);

    if (!session) {
      throw new Error(
        `Session not registered for requestId=${request.requestId}`,
      );
    }

    // Build CLI arguments
    const args = this.buildCliArgs(request);

    // Build environment — inherit parent env (which includes Claude CLI's own auth)
    // Do NOT explicitly set ANTHROPIC_API_KEY; let Claude CLI use its own auth.
    const env: Record<string, string> = {
      ...this.filterEnv(process.env),
      ...request.envVars,
    };

    if (request.sandboxId) {
      env.SANDBOX_EXEC_ENDPOINT = request.sandboxId;
    }

    const cwd = process.env.GATEWAY_WORKSPACE_DIR ?? process.cwd();
    console.log(`[gateway:${sessionId}] Spawning: claude ${args.join(" ")}`);
    console.log(`[gateway:${sessionId}] CWD: ${cwd}`);
    console.log(
      `[gateway:${sessionId}] ANTHROPIC_API_KEY in env: ${!!env.ANTHROPIC_API_KEY}`,
    );
    console.log(
      `[gateway:${sessionId}] CLAUDECODE in env: ${!!env.CLAUDECODE}`,
    );
    if (env.ANTHROPIC_BASE_URL) {
      console.log(
        `[gateway:${sessionId}] Provider proxy: ${env.ANTHROPIC_BASE_URL}`,
      );
    }

    // Spawn the Claude CLI process
    const child = cpSpawn("claude", args, {
      stdio: ["pipe", "pipe", "pipe"],
      cwd,
      env,
    });

    console.log(`[gateway:${sessionId}] Spawned PID: ${child.pid}`);

    // Handle spawn error (process failed to start)
    child.on("error", async (err) => {
      console.error(
        `[gateway:${sessionId}] Failed to spawn agent process: ${err.message}`,
      );
      // Remove session — it never successfully started
      this.sessions.delete(request.requestId);
      this.processes.delete(request.requestId);

      const errorEvent: ExecutionEventError = {
        type: "error",
        requestId: request.requestId,
        errorCode: "AGENT_SPAWN_FAILED",
        errorMessage: err.message,
        timestamp: new Date().toISOString(),
      };

      await deliverEvent(
        session.callbackUrl,
        session.callbackToken,
        errorEvent,
        { threadId: session.threadId, threadChatId: session.threadChatId },
      ).catch((deliveryErr) => {
        console.error(
          `[gateway:${sessionId}] Failed to deliver spawn error event:`,
          deliveryErr,
        );
      });
    });

    // Track process
    this.processes.set(request.requestId, child);

    // Update session with actual PID
    if (child.pid != null) {
      session.pid = child.pid;
    }

    // Deliver turn_started event
    const turnStarted: ExecutionEventTurnStarted = {
      type: "turn_started",
      requestId: request.requestId,
      sessionId,
      processId: child.pid ?? -1,
      timestamp: new Date().toISOString(),
    };

    void deliverEvent(session.callbackUrl, session.callbackToken, turnStarted, {
      threadId: session.threadId,
      threadChatId: session.threadChatId,
    }).catch((err) => {
      console.error(
        `[gateway:${sessionId}] Failed to deliver turn_started:`,
        err,
      );
    });

    // Stream stdout — each line is a JSON event
    this.attachStdoutHandler(child, session);

    // Stream stderr — log for debugging
    this.attachStderrHandler(child, sessionId);

    // Handle process exit
    this.attachExitHandler(child, session);

    // With --print, user message is passed as positional arg.
    // Close stdin so the process doesn't hang waiting for input.
    if (child.stdin) {
      child.stdin.end();
    }

    return sessionId;
  }

  // ─── Kill Session ───────────────────────────────────────────────────

  killSession(requestId: string, reason: string): void {
    const session = this.sessions.get(requestId);
    const child = this.processes.get(requestId);

    if (!session || !child) return;

    console.log(`[gateway:${session.sessionId}] Killing session: ${reason}`);

    // Send SIGTERM first
    child.kill("SIGTERM");

    // If still alive after 5s, send SIGKILL
    const killTimer = setTimeout(() => {
      if (!child.killed) {
        child.kill("SIGKILL");
      }
    }, SIGKILL_DELAY_MS);

    // Clean up timer on exit
    child.once("close", () => {
      clearTimeout(killTimer);
    });

    // Deliver error event for the kill
    const errorEvent: ExecutionEventError = {
      type: "error",
      requestId,
      errorCode: "AGENT_SPAWN_FAILED",
      errorMessage: `Session killed: ${reason}`,
      timestamp: new Date().toISOString(),
    };

    void deliverEvent(session.callbackUrl, session.callbackToken, errorEvent, {
      threadId: session.threadId,
      threadChatId: session.threadChatId,
    }).catch((err) => {
      console.error(
        `[gateway:${session.sessionId}] Failed to deliver kill error event:`,
        err,
      );
    });
  }

  // ─── Cleanup Scheduler ──────────────────────────────────────────────

  startCleanupScheduler(): void {
    if (this.cleanupInterval) return;

    this.cleanupInterval = setInterval(() => {
      const now = Date.now();

      for (const [requestId, session] of this.sessions) {
        if (session.status !== "running") continue;

        const idleTime = now - session.lastActivity.getTime();
        if (idleTime > this.idleTimeoutMs) {
          this.killSession(
            requestId,
            `Idle timeout (${Math.floor(idleTime / 1000)}s)`,
          );
        }
      }
    }, CLEANUP_INTERVAL_MS);
  }

  stopCleanupScheduler(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  // ─── Graceful Shutdown ──────────────────────────────────────────────

  async drainAndShutdown(): Promise<void> {
    this.draining = true;
    this.stopCleanupScheduler();

    console.log(`[gateway] Draining ${this.activeSessions} active sessions...`);

    // Send SIGTERM to all running processes
    for (const [requestId, child] of this.processes) {
      const session = this.sessions.get(requestId);
      if (session?.status === "running") {
        child.kill("SIGTERM");
      }
    }

    // Wait for all sessions to complete, up to 30s
    const deadline = Date.now() + DRAIN_TIMEOUT_MS;

    await new Promise<void>((resolve) => {
      const check = () => {
        if (this.activeSessions === 0 || Date.now() >= deadline) {
          resolve();
          return;
        }
        setTimeout(check, 500);
      };
      check();
    });

    // Force kill any remaining
    if (this.activeSessions > 0) {
      console.log(
        `[gateway] Force killing ${this.activeSessions} remaining sessions after drain timeout`,
      );
      for (const [_requestId, child] of this.processes) {
        if (!child.killed) {
          child.kill("SIGKILL");
        }
      }
    }
  }

  // ─── Private Helpers ────────────────────────────────────────────────

  private buildCliArgs(request: ExecutionRequest): string[] {
    const args = [
      "--print",
      "--output-format",
      "stream-json",
      "--model",
      request.model,
      "--dangerously-skip-permissions",
    ];

    if (request.systemPrompt) {
      args.push("--append-system-prompt", request.systemPrompt);
    }

    if (request.resumeSession && request.sessionId) {
      args.push("--resume", request.sessionId);
    }

    // User message as positional argument (required for --print mode)
    args.push(request.userMessage);

    return args;
  }

  private filterEnv(env: NodeJS.ProcessEnv): Record<string, string> {
    // Strip env vars that cause Claude CLI to detect a parent session and refuse to start
    const BLOCKED_PREFIXES = [
      "CLAUDECODE",
      "CLAUDE_CODE_",
      "ANTHROPIC_API_KEY",
    ];
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(env)) {
      if (
        value !== undefined &&
        !BLOCKED_PREFIXES.some((p) => key.startsWith(p))
      ) {
        result[key] = value;
      }
    }
    return result;
  }

  private attachStdoutHandler(
    child: ReturnType<typeof cpSpawn>,
    session: AgentSession,
  ): void {
    if (!child.stdout) return;

    let buffer = "";

    child.stdout.on("data", (chunk: Buffer) => {
      const raw = chunk.toString();
      console.log(
        `[gateway:${session.sessionId}] stdout chunk (${raw.length} bytes): ${raw.slice(0, 200)}`,
      );
      buffer += raw;

      // Process complete lines
      let newlineIdx: number;
      while ((newlineIdx = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIdx).trim();
        buffer = buffer.slice(newlineIdx + 1);

        if (!line) continue;

        try {
          const parsed = JSON.parse(line) as Record<string, unknown>;
          session.lastActivity = new Date();

          // Map Claude CLI stream-json events to ExecutionEvent
          const event = this.mapStreamEvent(parsed, session);
          if (event) {
            void deliverEvent(
              session.callbackUrl,
              session.callbackToken,
              event,
              {
                threadId: session.threadId,
                threadChatId: session.threadChatId,
              },
            ).catch((err) => {
              console.error(
                `[gateway:${session.sessionId}] Failed to deliver event:`,
                err,
              );
            });
          }
        } catch {
          console.warn(
            `[gateway:${session.sessionId}] Failed to parse stdout line: ${line.slice(0, 200)}`,
          );
        }
      }
    });
  }

  private attachStderrHandler(
    child: ReturnType<typeof cpSpawn>,
    sessionId: string,
  ): void {
    if (!child.stderr) return;

    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString().trim();
      if (text) {
        console.error(`[gateway:${sessionId}] stderr: ${text}`);
      }
    });
  }

  private attachExitHandler(
    child: ReturnType<typeof cpSpawn>,
    session: AgentSession,
  ): void {
    child.on("close", (code) => {
      const exitCode = code ?? 1;
      console.log(
        `[gateway:${session.sessionId}] Process exited with code ${exitCode}`,
      );

      if (exitCode === 0) {
        session.status = "complete";

        const completeEvent: ExecutionEventTurnComplete = {
          type: "turn_complete",
          requestId: session.requestId,
          sessionId: session.sessionId,
          result: null,
          costUsd: 0,
          durationMs: Date.now() - session.startedAt.getTime(),
          numTurns: 1,
          isError: false,
          timestamp: new Date().toISOString(),
        };

        void deliverEvent(
          session.callbackUrl,
          session.callbackToken,
          completeEvent,
          { threadId: session.threadId, threadChatId: session.threadChatId },
        ).catch((err) => {
          console.error(
            `[gateway:${session.sessionId}] Failed to deliver turn_complete:`,
            err,
          );
        });
      } else {
        session.status = "failed";

        const errorEvent: ExecutionEventError = {
          type: "error",
          requestId: session.requestId,
          errorCode: "AGENT_SPAWN_FAILED",
          errorMessage: `Agent process exited with code ${exitCode}`,
          timestamp: new Date().toISOString(),
        };

        void deliverEvent(
          session.callbackUrl,
          session.callbackToken,
          errorEvent,
          { threadId: session.threadId, threadChatId: session.threadChatId },
        ).catch((err) => {
          console.error(
            `[gateway:${session.sessionId}] Failed to deliver exit error:`,
            err,
          );
        });
      }

      // Remove process reference immediately
      this.processes.delete(session.requestId);

      // Remove session after grace period for late event delivery
      setTimeout(() => {
        this.sessions.delete(session.requestId);
        clearBuffer(session.requestId);
      }, SESSION_REMOVAL_DELAY_MS);
    });
  }

  private mapStreamEvent(
    parsed: Record<string, unknown>,
    session: AgentSession,
  ): ExecutionEvent | null {
    const timestamp = new Date().toISOString();

    // Claude CLI stream-json emits events with a 'type' field
    // Map them to our ExecutionEvent discriminated union
    const type = parsed.type as string | undefined;

    if (type === "assistant") {
      // Claude stream-json: {type:"assistant", message:{content:[{type:"text",text:"..."}]}}
      const message = parsed.message as Record<string, unknown> | undefined;
      const contentBlocks = message?.content as
        | Array<Record<string, unknown>>
        | undefined;
      const text =
        contentBlocks
          ?.filter((b) => b.type === "text")
          .map((b) => b.text as string)
          .join("") ?? "";
      if (!text) return null;
      return {
        type: "text_delta",
        requestId: session.requestId,
        content: text,
        role: "assistant",
        parentToolUseId: null,
        timestamp,
      };
    }

    if (type === "tool_use") {
      return {
        type: "tool_use",
        requestId: session.requestId,
        toolName: String(parsed.name ?? parsed.tool ?? ""),
        toolInput: (parsed.input as Record<string, unknown>) ?? {},
        toolUseId: String(parsed.id ?? ""),
        timestamp,
      };
    }

    if (type === "tool_result") {
      return {
        type: "text_delta",
        requestId: session.requestId,
        content: String(parsed.content ?? parsed.output ?? ""),
        role: "tool_result",
        parentToolUseId: String(parsed.tool_use_id ?? parsed.id ?? ""),
        timestamp,
      };
    }

    if (type === "result") {
      // Final turn result: {type:"result", subtype:"success", result:"...", session_id:"..."}
      const subtype = parsed.subtype as string;
      if (subtype === "success" && parsed.result) {
        return {
          type: "text_delta",
          requestId: session.requestId,
          content: String(parsed.result),
          role: "assistant",
          parentToolUseId: null,
          timestamp,
        };
      }
      // Error results — deliver as error event
      if (parsed.is_error) {
        return {
          type: "error",
          requestId: session.requestId,
          errorCode: subtype ?? "unknown_error",
          errorMessage: String(parsed.result ?? parsed.error ?? "Agent error"),
          timestamp,
        } as ExecutionEventError;
      }
      return null;
    }

    // system, rate_limit_event, etc. — not forwarded
    return null;
  }
}

// ─── Singleton ───────────────────────────────────────────────────────────

let _manager: ProcessManager | null = null;

export function getProcessManager(): ProcessManager {
  if (!_manager) {
    _manager = new ProcessManager();
    _manager.startCleanupScheduler();
  }
  return _manager;
}

/** Reset the singleton (for testing). */
export function resetProcessManager(): void {
  if (_manager) {
    _manager.stopCleanupScheduler();
  }
  _manager = null;
}
