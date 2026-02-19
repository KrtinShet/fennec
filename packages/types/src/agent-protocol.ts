// ─── Agent Protocol Types ─────────────────────────────────────────────
// Canonical protocol specification for agent runtimes in Fennec.
// Any agent harness (Claude CLI, Gemini, Codex, etc.) must conform to
// these types. The gateway layer (gateway.types.ts) handles transport;
// this layer defines the semantic contract.
//
// Versioning strategy:
//   major bump = breaking change to existing types/fields
//   minor bump = additive (new event types, optional fields)

/** Protocol version. Bump major for breaking changes, minor for additive. */
export const AGENT_PROTOCOL_VERSION = "1.0" as const;

// ─── Agent Input ──────────────────────────────────────────────────────

/** Configuration options for an agent execution. */
export interface AgentConfig {
  /** Model identifier (e.g. "sonnet", "opus", "gemini-2.5-pro"). */
  model: string;
  /** Sampling temperature. */
  temperature?: number;
  /** Maximum tokens for the response. */
  maxTokens?: number;
  /** Tool permission mode. */
  permissionMode?: "allowAll" | "plan";
  /** MCP server configuration. */
  mcpConfig?: Record<string, unknown> | null;
  /** Environment variables to inject into the agent process. */
  envVars?: Record<string, string>;
}

/** A message in the conversation history passed to the agent. */
export interface AgentMessage {
  /** Message role. */
  role: "user" | "assistant" | "system";
  /** Text content of the message, or structured content blocks. */
  content: string;
  /** Tool calls made by the assistant in this message (assistant role only). */
  toolCalls?: ToolCall[];
}

/** Definition of a tool the agent can invoke. */
export interface ToolDefinition {
  /** Unique tool name. */
  name: string;
  /** Human-readable description of the tool. */
  description: string;
  /** JSON Schema describing the tool's input parameters. */
  inputSchema: Record<string, unknown>;
}

/** A tool invocation by the agent. */
export interface ToolCall {
  /** Unique ID for this tool call. */
  id: string;
  /** Tool name being invoked. */
  name: string;
  /** Input arguments passed to the tool. */
  input: Record<string, unknown>;
}

/** Full input payload sent to an agent runtime's `spawn()` method. */
export interface AgentInput {
  /** System prompt compiled from context. */
  systemPrompt: string;
  /** Conversation history. */
  messages: AgentMessage[];
  /** Available tools. */
  tools: ToolDefinition[];
  /** Agent configuration. */
  config: AgentConfig;
  /** Session ID for resuming a prior conversation. */
  sessionId?: string;
}

// ─── Protocol Events (Output) ─────────────────────────────────────────

/** Base fields included in every protocol event. */
interface ProtocolEventBase {
  /** Protocol version that produced this event. */
  protocolVersion: typeof AGENT_PROTOCOL_VERSION;
}

/** Incremental text output from the agent. */
export interface ProtocolTextDelta extends ProtocolEventBase {
  type: "text_delta";
  /** The text content chunk. */
  content: string;
  /** Session ID if available. */
  sessionId?: string;
}

/** Agent is invoking a tool. */
export interface ProtocolToolUse extends ProtocolEventBase {
  type: "tool_use";
  /** Unique ID for this tool invocation. */
  id: string;
  /** Tool name being invoked. */
  name: string;
  /** Arguments passed to the tool. */
  arguments: Record<string, unknown>;
  /** Session ID if available. */
  sessionId?: string;
}

/** Result returned from a tool invocation. */
export interface ProtocolToolResult extends ProtocolEventBase {
  type: "tool_result";
  /** ID of the tool_use event this result corresponds to. */
  toolUseId: string;
  /** Result content. */
  content: string;
  /** Whether the tool execution errored. */
  isError: boolean;
}

/** Error event from the agent runtime. */
export interface ProtocolError extends ProtocolEventBase {
  type: "error";
  /** Machine-readable error code. */
  code: string;
  /** Human-readable error message. */
  message: string;
  /** Whether the caller should retry. */
  retryable: boolean;
}

/** Token usage and cost report. */
export interface ProtocolCostReport extends ProtocolEventBase {
  type: "cost_report";
  /** Number of input tokens consumed. */
  inputTokens: number;
  /** Number of output tokens generated. */
  outputTokens: number;
  /** Number of cache-read tokens (Anthropic prompt caching). */
  cacheReadTokens?: number;
  /** Model used for this report. */
  model: string;
}

/** Agent execution status transition. */
export interface ProtocolStatusChange extends ProtocolEventBase {
  type: "status_change";
  /** Previous status. */
  fromStatus: string;
  /** New status. */
  toStatus: string;
  /** Session ID if available. */
  sessionId?: string;
}

/** Discriminated union of all protocol events streamed from an agent runtime. */
export type ProtocolEvent =
  | ProtocolTextDelta
  | ProtocolToolUse
  | ProtocolToolResult
  | ProtocolError
  | ProtocolCostReport
  | ProtocolStatusChange;

/** All possible protocol event type discriminators. */
export type ProtocolEventType = ProtocolEvent["type"];

// ─── Agent Capabilities ───────────────────────────────────────────────

/** Declares what features an agent runtime supports. Used for feature negotiation. */
export interface AgentCapabilities {
  /** Whether the runtime supports streaming output. */
  streaming: boolean;
  /** Whether the runtime supports tool use. */
  toolUse: boolean;
  /** Whether the runtime can accept image inputs. */
  imageInput: boolean;
  /** Whether the runtime can execute code in a sandbox. */
  codeExecution: boolean;
  /** Whether the runtime supports MCP servers. */
  mcpSupport: boolean;
  /** List of model identifiers this runtime supports. */
  supportedModels: string[];
}

// ─── Health Check Types ───────────────────────────────────────────────

/** Result of a runtime health check probe. */
export interface HealthStatus {
  /** Whether the runtime is healthy and ready to accept work. */
  healthy: boolean;
  /** Round-trip latency of the health check in milliseconds. */
  latencyMs: number;
  /** When this health check was performed. */
  lastChecked: Date;
  /** Error message if the check failed. */
  error?: string;
  /** Runtime version string if available. */
  runtimeVersion?: string;
}

/** Configuration for periodic health checking. */
export interface HealthCheckConfig {
  /** Interval between health checks in milliseconds. Default 60000 (60s). */
  intervalMs: number;
  /** Timeout for a single health check in milliseconds. Default 5000 (5s). */
  timeoutMs: number;
  /** Number of consecutive failures before marking unhealthy. Default 3. */
  failureThreshold: number;
  /** Number of consecutive successes before marking healthy. Default 1. */
  successThreshold: number;
}

// ─── Agent Runtime Interface ──────────────────────────────────────────

/**
 * Interface that all agent runtimes must implement.
 * This is the canonical contract between Fennec's execution layer
 * and any agent harness (Claude CLI, Gemini, Codex, etc.).
 */
export interface AgentRuntime {
  /**
   * Spawn an agent session and return an async iterable of protocol events.
   * The iterable completes when the agent finishes execution.
   */
  spawn(input: AgentInput): AsyncIterable<ProtocolEvent>;

  /**
   * Terminate an active agent session.
   * @param sessionId - The session to kill.
   */
  kill(sessionId: string): Promise<void>;

  /**
   * Return the capabilities of this agent runtime.
   * Used for feature negotiation and routing decisions.
   */
  getCapabilities(): AgentCapabilities;

  /**
   * Perform a health check on this runtime.
   * Optional — runtimes that don't implement this are assumed healthy.
   */
  checkHealth?(): Promise<HealthStatus>;
}
