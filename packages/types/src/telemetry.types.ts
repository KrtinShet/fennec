// ─── Span Names ──────────────────────────────────────────────────────────
// Consistent span names used across the execution pipeline.

export const SpanName = {
  // Turn processor spans
  TURN_CREATE: "turn.create",
  TURN_COMPILE_CONTEXT: "turn.compile_context",
  TURN_DISPATCH_AGENT: "turn.dispatch_agent",

  // Queue processor spans
  QUEUE_ENQUEUE: "queue.enqueue",
  QUEUE_DEQUEUE: "queue.dequeue",
  QUEUE_PROCESS: "queue.process",

  // Sandbox manager spans
  SANDBOX_PROVISION: "sandbox.provision",
  SANDBOX_SETUP: "sandbox.setup",
  SANDBOX_TEARDOWN: "sandbox.teardown",

  // Daemon spans
  DAEMON_SPAWN: "daemon.spawn",
  DAEMON_STREAM: "daemon.stream",
  DAEMON_DELIVER: "daemon.deliver",

  // Tool call spans
  TOOL_CALL: "tool.call",
  TOOL_RESULT: "tool.result",

  // HTTP request spans
  HTTP_REQUEST: "http.request",

  // Database spans
  DB_QUERY: "db.query",

  // Auth spans
  AUTH_VERIFY: "auth.verify",

  // WebSocket spans
  WS_MESSAGE: "ws.message",
} as const;

export type SpanName = (typeof SpanName)[keyof typeof SpanName];

// ─── Span Attribute Keys ─────────────────────────────────────────────────
// Semantic attribute keys attached to spans for structured metadata.

export const SpanAttr = {
  WORKSPACE_ID: "fennec.workspace.id",
  PROJECT_ID: "fennec.project.id",
  THREAD_ID: "fennec.thread.id",
  TURN_ID: "fennec.turn.id",
  TASK_ID: "fennec.task.id",
  SANDBOX_ID: "fennec.sandbox.id",
  SANDBOX_PROVIDER: "fennec.sandbox.provider",
  AGENT_MODEL: "fennec.agent.model",
  AGENT_TYPE: "fennec.agent.type",
  PERMISSION_MODE: "fennec.permission_mode",
  RETRY_COUNT: "fennec.retry_count",
  SESSION_ID: "fennec.session.id",
  MESSAGE_COUNT: "fennec.message_count",
  TOKEN_COUNT: "fennec.token_count",
  INPUT_TOKENS: "fennec.input_tokens",
  OUTPUT_TOKENS: "fennec.output_tokens",
  CACHE_READ_TOKENS: "fennec.cache_read_tokens",
  COST_USD: "fennec.cost_usd",
  DURATION_MS: "fennec.duration_ms",

  // HTTP attributes
  HTTP_METHOD: "http.method",
  HTTP_ROUTE: "http.route",
  HTTP_STATUS_CODE: "http.status_code",

  // DB attributes
  DB_TABLE: "db.table",
  DB_OPERATION: "db.operation",

  // Auth attributes
  AUTH_METHOD: "fennec.auth.method",
  AUTH_TOKEN_TYPE: "fennec.auth.token_type",

  // Tool call attributes
  TOOL_NAME: "fennec.tool.name",
  TOOL_USE_ID: "fennec.tool.use_id",
  TOOL_IS_ERROR: "fennec.tool.is_error",

  // Trace context propagation
  TRACE_ID: "fennec.trace.id",
  TRACEPARENT: "fennec.traceparent",

  // WebSocket attributes
  WS_EVENT_TYPE: "ws.event_type",
  WS_CHANNEL: "ws.channel",
} as const;

export type SpanAttr = (typeof SpanAttr)[keyof typeof SpanAttr];

// ─── Auth Audit Event Types ─────────────────────────────────────────────
export type AuthEventType =
  | "token.issued"
  | "token.revoked"
  | "token.rotated"
  | "token.expired"
  | "auth.allowed"
  | "auth.denied";

export interface AuthAuditEvent {
  eventType: AuthEventType;
  actorId: string | null;
  tokenType: string | null;
  workspaceId: string | null;
  resource: string;
  outcome: "success" | "failure";
  timestamp: string;
  ip: string | null;
  userAgent: string | null;
}
