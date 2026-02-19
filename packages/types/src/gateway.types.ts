// ─── Daemon Gateway Types ──────────────────────────────────────────────
// API contract between the API server and the Daemon Gateway service.
// See: docs/system-design/daemon-gateway-architecture.md

/** Permission modes for agent execution. */
export type GatewayPermissionMode = "allowAll" | "plan";

/** Agent model identifiers. */
export type GatewayAgentModel = "sonnet" | "opus" | "haiku";

/** Execution request sent from API server to the gateway via POST /execute. */
export interface ExecutionRequest {
  /** Idempotency key — gateway deduplicates by this ID. */
  requestId: string;

  /** Thread ID this execution belongs to. */
  threadId: string;

  /** Turn ID for turn-based (conversational) execution. Mutually exclusive with taskId. */
  turnId: string | null;

  /** Task ID for task-based (queued) execution. Mutually exclusive with turnId. */
  taskId: string | null;

  /** Workspace ID for scoping. */
  workspaceId: string;

  /** Target sandbox identifier (Docker container ID, E2B sandbox ID). */
  sandboxId: string;

  /** Claude session ID for resuming a previous conversation. */
  sessionId: string | null;

  /** AI model to use. */
  model: GatewayAgentModel;

  /** System prompt compiled from context. */
  systemPrompt: string;

  /** User-facing message / task prompt. */
  userMessage: string;

  /** Tool permission mode. */
  permissionMode: GatewayPermissionMode;

  /** MCP server configuration for the agent process. Null if no MCP. */
  mcpConfig: Record<string, unknown> | null;

  /** Environment variables to pass to the agent process. */
  envVars: Record<string, string>;

  /** Whether to resume an existing Claude session (preserves conversation history). */
  resumeSession: boolean;
}

/** Stop request sent from API server to the gateway via POST /stop. */
export interface StopRequest {
  /** Request ID matching the original ExecutionRequest. */
  requestId: string;

  /** Thread ID. */
  threadId: string;

  /** Thread chat ID (turn or task ID). */
  threadChatId: string;
}

// ─── Execution Result Streaming Events ──────────────────────────────────

/** Discriminated union of all events streamed from gateway to API server. */
export type ExecutionEvent =
  | ExecutionEventTurnStarted
  | ExecutionEventTextDelta
  | ExecutionEventToolUse
  | ExecutionEventTurnComplete
  | ExecutionEventError;

/** Agent process spawned, execution has begun. */
export interface ExecutionEventTurnStarted {
  type: "turn_started";
  requestId: string;
  sessionId: string;
  processId: number;
  timestamp: string;
}

/** Incremental text output from the agent. */
export interface ExecutionEventTextDelta {
  type: "text_delta";
  requestId: string;
  /** The text content chunk. */
  content: string;
  /** Source role: assistant output or tool result. */
  role: "assistant" | "tool_result";
  /** Parent tool use ID if this is a nested tool result. */
  parentToolUseId: string | null;
  timestamp: string;
}

/** Agent invoked a tool. */
export interface ExecutionEventToolUse {
  type: "tool_use";
  requestId: string;
  toolName: string;
  toolInput: Record<string, unknown>;
  toolUseId: string;
  timestamp: string;
}

/** Agent finished execution (success, error, or user-stopped). */
export interface ExecutionEventTurnComplete {
  type: "turn_complete";
  requestId: string;
  sessionId: string;
  /** Final result text (for success). */
  result: string | null;
  /** Total API cost in USD. */
  costUsd: number;
  /** Wall-clock duration in milliseconds. */
  durationMs: number;
  /** Number of agent turns taken. */
  numTurns: number;
  /** Whether the execution ended in error. */
  isError: boolean;
  timestamp: string;
}

/** Fatal error during execution. */
export interface ExecutionEventError {
  type: "error";
  requestId: string;
  errorCode: GatewayErrorCode;
  errorMessage: string;
  timestamp: string;
}

// ─── Gateway Health ─────────────────────────────────────────────────────

/** Response from GET /health on the gateway. */
export interface GatewayHealthResponse {
  /** Overall health status. */
  status: "ok" | "degraded";
  /** Number of currently active agent sessions. */
  activeSessions: number;
  /** Maximum concurrent sessions the gateway supports. */
  maxSessions: number;
  /** Uptime in seconds. */
  uptime: number;
  /** Gateway protocol version. */
  version: string;
}

// ─── Error Codes ────────────────────────────────────────────────────────

/** Error codes returned by the gateway in error responses and events. */
export type GatewayErrorCode =
  | "SANDBOX_UNREACHABLE"
  | "AGENT_SPAWN_FAILED"
  | "SESSION_NOT_FOUND"
  | "CAPACITY_EXCEEDED";
