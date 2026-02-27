/**
 * ChatAgentManager — manages agent processes for chat threads.
 *
 * Spawns Claude Code CLI directly (rather than going through the agent plugin)
 * so we have direct access to stdout for real-time SSE streaming.
 * Uses the same CLI binary and args as the agent-claude-code plugin.
 */

import { spawn as cpSpawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { parseLine, type ParsedMessage } from "@fennec/plugin-agent-claude-code";
import type { ActivityState } from "@fennec/core";
import type { AgentRegistry } from "../executor/task-executor.js";
import type { ChatStore, ChatThreadMode } from "../routes/chat.js";
import { getDepthPrompt, type ComplexityLevel } from "../classifier.js";

// SSE event types emitted to the client
export type ChatSSEEvent =
  | { type: "text_delta"; content: string; raw?: unknown }
  | { type: "tool_use_start"; toolName: string; toolCallId?: string; toolInput?: Record<string, unknown>; raw?: unknown }
  | { type: "tool_result"; content: string; toolCallId?: string; raw?: unknown }
  | { type: "status"; state: ActivityState }
  | { type: "done"; sessionId: string }
  | { type: "error"; message: string }
  | { type: "execution_start"; taskId: string; taskTitle?: string; sessionId: string }
  | { type: "execution_progress"; elapsed: number; state: ActivityState }
  | { type: "execution_complete"; taskId: string; summary: string };

interface ActiveSession {
  threadId: string;
  sessionId: string;
  mode: ChatThreadMode;
  pid: number | undefined;
  proc: ChildProcess;
  emitter: EventEmitter;
  buffer: string;
  exited: boolean;
  exitCode: number | null;
  lastOutputAt: number;
  startedAt: number;
  assistantContent: string[]; // accumulate assistant text for final save
  taskId?: string; // linked task for execution agents
  taskTitle?: string;
  isExecution: boolean; // whether this is an execution agent (vs chat agent)
  toolCallCount: number; // track tool calls for summary
  filesModified: Set<string>; // track unique files modified
}

const STUCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const STALE_SESSION_TIMEOUT_MS = 5_000; // if process exits within 5s of resume, session is stale
const CLEANUP_DELAY_MS = 10_000; // delay cleanup after exit to let SSE subscribers drain
const MAX_CONTEXT_MESSAGES = 50;
const MAX_CONTEXT_CHARS = 32_000;

const PLANNING_MODE_PROMPT = `You are in PLANNING mode. You may: generate diagrams, write specifications, ask clarifying questions, analyze requirements, suggest architecture. You may NOT: create tasks, spawn execution agents, modify code, run commands. If the user asks you to build or implement, explain that they need to switch to Execution mode.`;

const EXECUTION_MODE_PROMPT = `You are in EXECUTION mode. You may: create ideas, proposals, and tasks via Fennec MCP tools. You may: spawn sub-agents for task execution. You may: analyze code, run commands, make changes. Confirm significant actions before proceeding.`;

/** Tool names that are restricted in planning mode */
const PLANNING_RESTRICTED_TOOLS = new Set([
  "fennec_create_task",
  "fennec_create_idea",
  "fennec_create_proposal",
  "fennec_execute_task",
  "fennec_update_task",
  "fennec_submit_proposal",
  "fennec_approve_proposal",
]);

export interface ChatAgentManagerConfig {
  cliBin?: string;
  extraArgs?: string[];
}

export class ChatAgentManager {
  private sessions = new Map<string, ActiveSession>(); // threadId -> session
  private cliBin: string;
  private extraArgs: string[];

  constructor(
    private chatStore: ChatStore,
    config?: ChatAgentManagerConfig,
    private agentRegistry?: AgentRegistry,
  ) {
    this.cliBin = config?.cliBin ?? "claude";
    this.extraArgs = config?.extraArgs ?? [];
  }

  /** Spawn an agent for a chat thread */
  async spawn(
    threadId: string,
    opts: {
      workspacePath: string;
      claudeSessionId?: string | null;
      mode?: ChatThreadMode;
      complexity?: ComplexityLevel;
      taskId?: string;
      taskTitle?: string;
    },
  ): Promise<{ sessionId: string }> {
    const mode = opts.mode ?? "planning";
    const complexity = opts.complexity;

    // Check if there's already an active agent for this thread
    const existing = this.sessions.get(threadId);
    if (existing && !existing.exited) {
      return { sessionId: existing.sessionId };
    }
    // Clean up exited session if any
    if (existing) {
      this.cleanup(threadId);
    }

    // Build context from thread history with mode-specific system prompt
    const context = await this.buildContext(threadId, mode, complexity);

    const taskMeta = opts.taskId ? { taskId: opts.taskId, taskTitle: opts.taskTitle } : undefined;

    // Try with --resume if we have a session ID
    if (opts.claudeSessionId) {
      const result = await this.spawnProcess(threadId, context, opts.workspacePath, opts.claudeSessionId, mode, taskMeta);

      // Wait briefly to detect stale session (quick exit = stale)
      const isStale = await this.waitForStaleCheck(threadId);
      if (isStale) {
        this.cleanup(threadId);
        // Fall back to fresh spawn without resume
        return this.spawnProcess(threadId, context, opts.workspacePath, null, mode, taskMeta);
      }

      return result;
    }

    // Fresh spawn (no resume)
    return this.spawnProcess(threadId, context, opts.workspacePath, null, mode, taskMeta);
  }

  /** Wait briefly after spawn to detect stale resume sessions */
  private waitForStaleCheck(threadId: string): Promise<boolean> {
    return new Promise((resolve) => {
      const session = this.sessions.get(threadId);
      if (!session) {
        resolve(true);
        return;
      }
      if (session.exited) {
        resolve(session.exitCode !== 0);
        return;
      }

      const timer = setTimeout(() => {
        // Process is still running after timeout — not stale
        session.proc.off("exit", onExit);
        resolve(false);
      }, STALE_SESSION_TIMEOUT_MS);

      const onExit = (code: number | null) => {
        clearTimeout(timer);
        // Non-zero exit within timeout = stale session
        resolve(code !== 0);
      };

      session.proc.once("exit", onExit);
    });
  }

  /** Spawn the actual CLI process and wire up event handlers */
  private async spawnProcess(
    threadId: string,
    context: string,
    workspacePath: string,
    resumeSessionId: string | null,
    mode: ChatThreadMode,
    taskMeta?: { taskId: string; taskTitle?: string },
  ): Promise<{ sessionId: string }> {
    const sessionId = resumeSessionId ?? randomUUID();

    const args: string[] = [
      "--print",
      "--output-format",
      "stream-json",
      "--verbose",
      ...this.extraArgs,
    ];

    // Session continuity via --resume
    if (resumeSessionId) {
      args.push("--resume", resumeSessionId);
    }

    // Append context as the prompt
    args.push(context);

    // Strip all Claude Code env vars to avoid nested session detection
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
      if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
        delete env[key];
      }
    }

    const proc = cpSpawn(this.cliBin, args, {
      cwd: workspacePath,
      stdio: ["pipe", "pipe", "pipe"],
      env,
    });

    // Close stdin — Claude CLI blocks on open piped stdin.
    // For --print mode the prompt is passed as an arg, stdin is unused.
    proc.stdin?.end();

    const emitter = new EventEmitter();
    const session: ActiveSession = {
      threadId,
      sessionId,
      mode,
      pid: proc.pid,
      proc,
      emitter,
      buffer: "",
      exited: false,
      exitCode: null,
      lastOutputAt: Date.now(),
      startedAt: Date.now(),
      assistantContent: [],
      taskId: taskMeta?.taskId,
      taskTitle: taskMeta?.taskTitle,
      isExecution: !!taskMeta,
      toolCallCount: 0,
      filesModified: new Set<string>(),
    };

    this.sessions.set(threadId, session);

    // Register with global agent registry for /api/agents visibility
    this.agentRegistry?.register({ sessionId, pid: proc.pid });

    // Stream stdout — parse JSONL and emit SSE events
    proc.stdout?.on("data", (chunk: Buffer) => {
      session.lastOutputAt = Date.now();
      const text = chunk.toString();
      console.error(`[chat-agent stdout] ${text.substring(0, 200)}`);
      session.buffer += text;
      this.processBuffer(session);
    });

    // Stream stderr — log for debugging and emit status
    proc.stderr?.on("data", (chunk: Buffer) => {
      session.lastOutputAt = Date.now();
      const text = chunk.toString().trim();
      if (text) {
        console.error(`[chat-agent stderr] ${text}`);
        session.emitter.emit("event", {
          type: "status",
          state: "active" as ActivityState,
        } satisfies ChatSSEEvent);
      }
    });

    proc.on("exit", (code) => {
      session.exited = true;
      session.exitCode = code;
      // Flush remaining buffer
      if (session.buffer.trim()) {
        session.buffer += "\n";
        this.processBuffer(session);
      }
      void this.onAgentExit(threadId);
    });

    proc.on("error", (err) => {
      session.exited = true;
      session.exitCode = -1;
      session.emitter.emit("event", {
        type: "error",
        message: `Process error: ${err.message}`,
      } satisfies ChatSSEEvent);
      void this.onAgentExit(threadId);
    });

    // Save spawn event as system message
    const spawnContent = taskMeta
      ? `Execution agent spawned for task: ${taskMeta.taskTitle ?? taskMeta.taskId}`
      : `Agent spawned (session: ${sessionId}${resumeSessionId ? ", resumed" : ""})`;

    await this.chatStore.createMessage({
      threadId,
      role: "system",
      content: spawnContent,
      metadata: { sessionId, pid: proc.pid, resumed: !!resumeSessionId, taskId: taskMeta?.taskId },
    });

    // Emit execution_start for execution agents
    if (taskMeta) {
      session.emitter.emit("event", {
        type: "execution_start",
        taskId: taskMeta.taskId,
        taskTitle: taskMeta.taskTitle,
        sessionId,
      } satisfies ChatSSEEvent);
    }

    return { sessionId };
  }

  /** Subscribe to SSE events for a thread */
  subscribe(threadId: string, callback: (event: ChatSSEEvent) => void): () => void {
    const session = this.sessions.get(threadId);
    if (!session) {
      callback({ type: "error", message: "No active agent for this thread" });
      return () => {};
    }

    const listener = (event: ChatSSEEvent) => callback(event);
    session.emitter.on("event", listener);

    return () => {
      session.emitter.off("event", listener);
    };
  }

  /** Send a user message to the running agent.
   *  Since --print mode closes stdin, this kills the current agent
   *  and the caller should respawn with updated context.
   */
  async send(threadId: string, _message: string): Promise<void> {
    const session = this.sessions.get(threadId);
    if (!session) {
      throw new Error("No active agent for this thread");
    }
    if (session.exited) {
      throw new Error("Agent has exited — respawn to continue");
    }

    // Kill current agent; caller should respawn to include new message in context
    await this.kill(threadId);
  }

  /** Check if a thread has an active (or recently exited) session */
  getActiveSession(threadId: string): {
    sessionId: string;
    state: ActivityState;
    taskId?: string;
    taskTitle?: string;
    isExecution: boolean;
    elapsed: number;
    toolCallCount: number;
    filesModified: number;
  } | null {
    const session = this.sessions.get(threadId);
    if (!session) return null;

    // Don't clean up exited sessions here — let onAgentExit handle it with delay
    // Just report the state

    const sinceLastOutput = Date.now() - session.lastOutputAt;
    let state: ActivityState;
    if (session.exited) {
      state = "exited";
    } else if (sinceLastOutput > STUCK_TIMEOUT_MS) {
      state = "stuck";
    } else if (sinceLastOutput < 30_000) {
      state = "active";
    } else {
      state = "idle";
    }

    return {
      sessionId: session.sessionId,
      state,
      taskId: session.taskId,
      taskTitle: session.taskTitle,
      isExecution: session.isExecution,
      elapsed: Math.round((Date.now() - session.startedAt) / 1000),
      toolCallCount: session.toolCallCount,
      filesModified: session.filesModified.size,
    };
  }

  /** Kill the agent for a thread */
  async kill(threadId: string): Promise<void> {
    const session = this.sessions.get(threadId);
    if (!session || session.exited) {
      if (session) this.cleanup(threadId);
      return;
    }
    session.proc.kill("SIGTERM");
    // Give it 10 seconds, then SIGKILL
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        if (!session.exited) {
          session.proc.kill("SIGKILL");
        }
        resolve();
      }, 10_000);

      if (session.exited) {
        clearTimeout(timer);
        resolve();
      } else {
        session.proc.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      }
    });
    this.cleanup(threadId);
  }

  // --- Private methods ---

  private processBuffer(session: ActiveSession): void {
    const lines = session.buffer.split("\n");
    // Last element might be incomplete
    session.buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const parsed = parseLine(trimmed);
      if (!parsed) continue;
      this.emitParsedMessage(session, parsed);
    }
  }

  private emitParsedMessage(session: ActiveSession, msg: ParsedMessage): void {
    let event: ChatSSEEvent;

    switch (msg.type) {
      case "text_delta":
        // Real-time streaming delta from stream_event content_block_delta
        event = { type: "text_delta", content: msg.content, raw: msg.raw };
        break;

      case "assistant":
        // Consolidated assistant message — accumulate for final save
        session.assistantContent.push(msg.content);
        event = { type: "text_delta", content: msg.content, raw: msg.raw };
        break;

      case "tool_use": {
        const toolName = msg.toolName ?? "unknown";

        // Enforce planning mode restrictions
        if (session.mode === "planning" && PLANNING_RESTRICTED_TOOLS.has(toolName)) {
          event = {
            type: "error",
            message: `Tool "${toolName}" is not allowed in planning mode. Switch to execution mode to create entities or modify code.`,
          };
          break;
        }

        // Track execution metrics
        session.toolCallCount++;
        if (session.isExecution && msg.toolInput) {
          const filePath = msg.toolInput["file_path"] as string | undefined
            ?? msg.toolInput["path"] as string | undefined;
          if (filePath && (toolName === "edit" || toolName === "write" || toolName === "edit_file" || toolName === "write_file" || toolName === "create_file")) {
            session.filesModified.add(filePath);
          }
        }

        event = {
          type: "tool_use_start",
          toolName,
          toolCallId: msg.toolCallId,
          toolInput: msg.toolInput,
          raw: msg.raw,
        };
        break;
      }

      case "tool_result":
        event = { type: "tool_result", content: msg.content, toolCallId: msg.toolCallId, raw: msg.raw };
        break;

      case "result":
        // Final result event with cost data — skip emitting to SSE
        // (the "done" event handles session end signaling)
        return;

      case "system":
        event = { type: "status", state: "active" };
        break;

      default:
        // Unknown type — skip
        return;
    }

    session.emitter.emit("event", event);
  }

  private async buildContext(threadId: string, mode: ChatThreadMode, complexity?: ComplexityLevel): Promise<string> {
    const messages = await this.chatStore.listMessages(threadId, MAX_CONTEXT_MESSAGES);

    // Filter to user/assistant messages for context
    const relevant = (messages as Array<{ role: string; content: string }>).filter(
      (m) => m.role === "user" || m.role === "assistant",
    );

    // Mode-specific system prompt
    const modePrompt = mode === "execution" ? EXECUTION_MODE_PROMPT : PLANNING_MODE_PROMPT;

    // Depth-specific prompt addition (only in execution mode)
    const depthPrompt = mode === "execution" && complexity ? `\n\n${getDepthPrompt(complexity)}` : "";

    // Build context string, respecting char limit
    const parts: string[] = [];
    let totalChars = 0;

    // Work backwards from most recent
    for (let i = relevant.length - 1; i >= 0; i--) {
      const msg = relevant[i]!;
      const line = `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`;
      if (totalChars + line.length > MAX_CONTEXT_CHARS) break;
      parts.unshift(line);
      totalChars += line.length;
    }

    if (parts.length === 0) {
      return `${modePrompt}${depthPrompt}\n\nStart a new conversation. The user has initiated a chat thread.`;
    }

    return `${modePrompt}${depthPrompt}\n\nContinue the following conversation:\n\n${parts.join("\n\n")}`;
  }

  private async onAgentExit(threadId: string): Promise<void> {
    const session = this.sessions.get(threadId);
    if (!session) return;

    // Save accumulated assistant content as a message
    if (session.assistantContent.length > 0) {
      const fullContent = session.assistantContent.join("");
      if (fullContent.trim()) {
        await this.chatStore.createMessage({
          threadId,
          role: "assistant",
          content: fullContent,
          metadata: { sessionId: session.sessionId },
        });
      }
    }

    // Update thread with claude session ID for resume
    await this.chatStore.updateThread(threadId, {
      claudeSessionId: session.sessionId,
    });

    // Emit execution_complete for execution agents
    if (session.isExecution && session.taskId) {
      const elapsed = Math.round((Date.now() - session.startedAt) / 1000);
      const summary = `Files modified: ${session.filesModified.size}. Tool calls: ${session.toolCallCount}. Duration: ${elapsed}s.${session.exitCode !== 0 ? ` Exit code: ${session.exitCode}` : ""}`;
      session.emitter.emit("event", {
        type: "execution_complete",
        taskId: session.taskId,
        summary,
      } satisfies ChatSSEEvent);
    }

    // Emit done event — SSE subscribers need this to close their connections
    session.emitter.emit("event", {
      type: "done",
      sessionId: session.sessionId,
    } satisfies ChatSSEEvent);

    // Delay cleanup so SSE subscribers have time to receive the done event
    setTimeout(() => {
      this.cleanup(threadId);
    }, CLEANUP_DELAY_MS);
  }

  private cleanup(threadId: string): void {
    const session = this.sessions.get(threadId);
    if (!session) return;

    this.agentRegistry?.unregister(session.sessionId);
    session.emitter.removeAllListeners();
    this.sessions.delete(threadId);
  }
}
