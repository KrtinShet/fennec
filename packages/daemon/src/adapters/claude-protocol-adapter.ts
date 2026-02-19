import type {
  AgentRuntime,
  AgentInput,
  AgentCapabilities,
  ProtocolEvent,
  ProtocolTextDelta,
  ProtocolToolUse,
  ProtocolToolResult,
  ProtocolError,
  ProtocolCostReport,
  ProtocolStatusChange,
} from "@fennec/types";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";
import { ClaudeAdapter } from "./claude.js";
import type { IDaemonRuntime } from "../runtime.types.js";

// ─── Claude stream-json event shapes ─────────────────────────────────
// These represent the raw JSON objects from `claude --output-format stream-json`

interface ClaudeStreamSystemInit {
  type: "system";
  subtype: "init";
  session_id: string;
  tools: string[];
  mcp_servers: { name: string; status: string }[];
}

interface ClaudeStreamAssistant {
  type: "assistant";
  message: { role: "assistant"; content: ClaudeContentBlock[] };
  session_id: string;
}

interface ClaudeStreamUser {
  type: "user";
  message: { role: "user"; content: ClaudeContentBlock[] };
  session_id: string;
}

interface ClaudeStreamResultSuccess {
  type: "result";
  subtype: "success";
  total_cost_usd: number;
  duration_ms: number;
  duration_api_ms: number;
  is_error: boolean;
  num_turns: number;
  result: string;
  session_id: string;
}

interface ClaudeStreamResultMaxTurns {
  type: "result";
  subtype: "error_max_turns";
  total_cost_usd: number;
  duration_ms: number;
  duration_api_ms: number;
  is_error: boolean;
  num_turns: number;
  session_id: string;
}

interface ClaudeStreamResultError {
  type: "result";
  subtype: "error_during_execution";
  is_error: true;
  duration_ms: number;
  num_turns: number;
  error: string;
  session_id: string;
}

type ClaudeStreamResult =
  | ClaudeStreamResultSuccess
  | ClaudeStreamResultMaxTurns
  | ClaudeStreamResultError;

type ClaudeStreamEvent =
  | ClaudeStreamSystemInit
  | ClaudeStreamAssistant
  | ClaudeStreamUser
  | ClaudeStreamResult;

type ClaudeContentBlock =
  | { type: "text"; text: string }
  | {
      type: "tool_use";
      id: string;
      name: string;
      input: Record<string, unknown>;
    }
  | {
      type: "tool_result";
      tool_use_id: string;
      content: string;
      is_error?: boolean;
    };

// ─── Capabilities ────────────────────────────────────────────────────

const CLAUDE_CAPABILITIES: AgentCapabilities = {
  streaming: true,
  toolUse: true,
  imageInput: true,
  codeExecution: true,
  mcpSupport: true,
  supportedModels: [
    "claude-sonnet-4-20250514",
    "claude-opus-4-20250514",
    "claude-haiku-4-5-20251001",
    "sonnet",
    "opus",
    "haiku",
  ],
};

// ─── Adapter Options ─────────────────────────────────────────────────

export interface ClaudeCliAdapterOptions {
  /** Daemon runtime for file I/O, process spawning, and logging. */
  runtime: IDaemonRuntime;
  /** Optional path to an MCP config file. */
  mcpConfigPath?: string | null;
}

// ─── ClaudeCliAdapter ────────────────────────────────────────────────

/**
 * Adapter that wraps the Claude CLI into the AgentRuntime protocol.
 * Reuses the existing ClaudeAdapter for command building and the
 * IDaemonRuntime for process spawning. Translates Claude's stream-json
 * events into ProtocolEvent instances.
 */
export class ClaudeCliAdapter implements AgentRuntime {
  private runtime: IDaemonRuntime;
  private mcpConfigPath: string | null;
  private legacyAdapter: ClaudeAdapter;
  /** Track active session PIDs for kill(). */
  private activeSessions = new Map<string, number>();

  constructor(options: ClaudeCliAdapterOptions) {
    this.runtime = options.runtime;
    this.mcpConfigPath = options.mcpConfigPath ?? null;
    this.legacyAdapter = new ClaudeAdapter();
  }

  getCapabilities(): AgentCapabilities {
    return CLAUDE_CAPABILITIES;
  }

  async kill(sessionId: string): Promise<void> {
    const pid = this.activeSessions.get(sessionId);
    if (pid) {
      this.runtime.killChildProcessGroup(pid);
      this.activeSessions.delete(sessionId);
    }
    await this.legacyAdapter.onProcessKilled(this.runtime, sessionId);
  }

  async *spawn(input: AgentInput): AsyncIterable<ProtocolEvent> {
    // Build the CLI command using the existing adapter
    const command = await this.legacyAdapter.buildCommand({
      runtime: this.runtime,
      prompt:
        input.messages.length > 0
          ? input.messages[input.messages.length - 1]!.content
          : "",
      sessionId: input.sessionId ?? null,
      model: input.config.model,
      mcpConfigPath: this.mcpConfigPath,
      permissionMode: input.config.permissionMode,
      systemPrompt: input.systemPrompt,
    });

    const env = {
      ...this.legacyAdapter.getEnvVars(this.runtime),
      ...input.config.envVars,
    };

    // Emit initial status change
    yield statusChange("idle", "running", input.sessionId);

    // Spawn the process and yield events as an async iterable
    let capturedSessionId = input.sessionId;

    const eventQueue: ProtocolEvent[] = [];
    let resolveNext: (() => void) | null = null;
    let done = false;

    const push = (event: ProtocolEvent) => {
      eventQueue.push(event);
      if (resolveNext) {
        resolveNext();
        resolveNext = null;
      }
    };

    const finish = () => {
      done = true;
      if (resolveNext) {
        resolveNext();
        resolveNext = null;
      }
    };

    const { processId } = this.runtime.spawnCommandLine(command, {
      env: { ...process.env, ...env },
      onStdoutLine: (line: string) => {
        if (!line.trim()) return;
        const parsed = this.legacyAdapter.parseOutput(line);
        if (!parsed) return;

        const events = this.translateEvent(
          parsed as unknown as ClaudeStreamEvent,
          capturedSessionId,
        );

        // Capture session ID from system init events
        const sessionId = (parsed as Record<string, unknown>).session_id as
          | string
          | undefined;
        if (sessionId) {
          capturedSessionId = sessionId;
        }

        for (const event of events) {
          push(event);
        }
      },
      onStderr: (_data: string) => {
        // stderr is logged by the runtime, we don't emit protocol events for it
      },
      onError: (error: Error) => {
        push(protocolError("AGENT_PROCESS_ERROR", error.message, true));
      },
      onClose: (code: number | null) => {
        if (code !== 0 && code !== null) {
          push(
            protocolError(
              "AGENT_EXIT_ERROR",
              `Claude CLI exited with code ${code}`,
              false,
            ),
          );
        }
        push(
          statusChange(
            "running",
            code === 0 ? "complete" : "failed",
            capturedSessionId,
          ),
        );
        finish();
      },
    });

    // Track the process for kill()
    if (processId && capturedSessionId) {
      this.activeSessions.set(capturedSessionId, processId);
    }

    // Yield events from the queue as they arrive
    while (!done || eventQueue.length > 0) {
      if (eventQueue.length > 0) {
        yield eventQueue.shift()!;
      } else if (!done) {
        await new Promise<void>((resolve) => {
          resolveNext = resolve;
        });
      }
    }

    // Clean up session tracking
    if (capturedSessionId) {
      this.activeSessions.delete(capturedSessionId);
    }
  }

  // ─── Event Translation ───────────────────────────────────────────

  /**
   * Translate a raw Claude stream-json event into one or more ProtocolEvents.
   * A single Claude event (e.g. "assistant" with multiple content blocks)
   * can produce multiple protocol events.
   */
  translateEvent(
    event: ClaudeStreamEvent,
    sessionId?: string,
  ): ProtocolEvent[] {
    switch (event.type) {
      case "system":
        return this.translateSystemEvent(event);
      case "assistant":
        return this.translateAssistantEvent(event, sessionId);
      case "user":
        return this.translateUserEvent(event);
      case "result":
        return this.translateResultEvent(event);
      default:
        return [];
    }
  }

  private translateSystemEvent(event: ClaudeStreamSystemInit): ProtocolEvent[] {
    // System init gives us the session_id — emit a status change with it
    return [statusChange("idle", "running", event.session_id)];
  }

  private translateAssistantEvent(
    event: ClaudeStreamAssistant,
    sessionId?: string,
  ): ProtocolEvent[] {
    const events: ProtocolEvent[] = [];
    const sid = sessionId ?? event.session_id;

    for (const block of event.message.content) {
      if (block.type === "text") {
        events.push(textDelta(block.text, sid));
      } else if (block.type === "tool_use") {
        events.push(toolUse(block.id, block.name, block.input, sid));
      }
    }

    return events;
  }

  private translateUserEvent(event: ClaudeStreamUser): ProtocolEvent[] {
    const events: ProtocolEvent[] = [];

    for (const block of event.message.content) {
      if (block.type === "tool_result") {
        events.push(
          toolResult(
            block.tool_use_id,
            typeof block.content === "string"
              ? block.content
              : JSON.stringify(block.content),
            block.is_error ?? false,
          ),
        );
      }
    }

    return events;
  }

  private translateResultEvent(event: ClaudeStreamResult): ProtocolEvent[] {
    const events: ProtocolEvent[] = [];

    // Extract cost report if available
    if ("total_cost_usd" in event && event.total_cost_usd !== undefined) {
      // Claude CLI doesn't report token counts directly in stream-json,
      // but we can estimate from cost. For now, report 0 tokens and
      // let the caller use the cost field from the raw event if needed.
      events.push(costReport(0, 0, "claude"));
    }

    // Error results
    if (event.is_error) {
      const message =
        event.subtype === "error_during_execution"
          ? (event as ClaudeStreamResultError).error
          : event.subtype === "error_max_turns"
            ? "Max turns exceeded"
            : "Unknown error";

      events.push(
        protocolError(
          event.subtype,
          message,
          event.subtype === "error_max_turns", // max turns is retryable
        ),
      );
    }

    // Text result for success
    if (event.subtype === "success" && "result" in event) {
      events.push(
        textDelta(
          (event as ClaudeStreamResultSuccess).result,
          event.session_id,
        ),
      );
    }

    return events;
  }
}

// ─── Protocol Event Constructors ─────────────────────────────────────

function textDelta(content: string, sessionId?: string): ProtocolTextDelta {
  return {
    type: "text_delta",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    content,
    sessionId,
  };
}

function toolUse(
  id: string,
  name: string,
  args: Record<string, unknown>,
  sessionId?: string,
): ProtocolToolUse {
  return {
    type: "tool_use",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    id,
    name,
    arguments: args,
    sessionId,
  };
}

function toolResult(
  toolUseId: string,
  content: string,
  isError: boolean,
): ProtocolToolResult {
  return {
    type: "tool_result",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    toolUseId,
    content,
    isError,
  };
}

function protocolError(
  code: string,
  message: string,
  retryable: boolean,
): ProtocolError {
  return {
    type: "error",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    code,
    message,
    retryable,
  };
}

function costReport(
  inputTokens: number,
  outputTokens: number,
  model: string,
): ProtocolCostReport {
  return {
    type: "cost_report",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    inputTokens,
    outputTokens,
    model,
  };
}

function statusChange(
  fromStatus: string,
  toStatus: string,
  sessionId?: string,
): ProtocolStatusChange {
  return {
    type: "status_change",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    fromStatus,
    toStatus,
    sessionId,
  };
}
