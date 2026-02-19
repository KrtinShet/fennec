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

  // WebSocket attributes
  WS_EVENT_TYPE: "ws.event_type",
  WS_CHANNEL: "ws.channel",
} as const;

export type SpanAttr = (typeof SpanAttr)[keyof typeof SpanAttr];
