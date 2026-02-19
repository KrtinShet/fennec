/**
 * Event catalog for the Fennec event bus.
 *
 * These are the domain events that flow through PG LISTEN/NOTIFY (cross-process)
 * and the in-process EventEmitter. They complement (not replace) the existing
 * WebSocket-layer types in ./types.ts which are used for client push.
 *
 * Each event is a discriminated union member keyed on `type`.
 */

// ─── Turn Events ────────────────────────────────────────────

export interface TurnCreatedEvent {
  type: "turn_created";
  payload: {
    turnId: string;
    conversationId: string;
    workspaceId: string;
    publishedAt?: number;
  };
}

export interface TurnStatusChangedEvent {
  type: "turn_status_changed";
  payload: {
    turnId: string;
    status: string;
    conversationId: string;
  };
}

export interface TurnCompletedEvent {
  type: "turn_completed";
  payload: {
    turnId: string;
    conversationId: string;
    tokensUsed?: number;
  };
}

// ─── Task Events ────────────────────────────────────────────

export interface TaskQueuedEvent {
  type: "task_queued";
  payload: {
    taskId: string;
    workspaceId: string;
    projectId: string;
    publishedAt?: number;
  };
}

export interface TaskStatusChangedEvent {
  type: "task_status_changed";
  payload: {
    taskId: string;
    status: string;
    workspaceId: string;
  };
}

// ─── Execution Events ───────────────────────────────────────

export interface ExecutionCompleteEvent {
  type: "execution_complete";
  payload: {
    executionContextId: string;
    sandboxStatus: string;
  };
}

export interface SandboxStatusChangedEvent {
  type: "sandbox_status_changed";
  payload: {
    executionContextId: string;
    sandboxStatus: string;
    bootingSubstatus?: string;
  };
}

// ─── Daemon Events ──────────────────────────────────────────

export interface DaemonMessageEvent {
  type: "daemon_message";
  payload: {
    conversationId: string;
    role: string;
    content: string;
    metadata?: Record<string, unknown>;
  };
}

// ─── Client Events ──────────────────────────────────────────

export interface QueryInvalidationEvent {
  type: "query_invalidation";
  payload: {
    queryKeys: string[][];
  };
}

// ─── Discriminated Union ────────────────────────────────────

export type FennecEvent =
  | TurnCreatedEvent
  | TurnStatusChangedEvent
  | TurnCompletedEvent
  | TaskQueuedEvent
  | TaskStatusChangedEvent
  | ExecutionCompleteEvent
  | SandboxStatusChangedEvent
  | DaemonMessageEvent
  | QueryInvalidationEvent;

/** All possible event type strings — useful for exhaustive switch checks. */
export type FennecEventType = FennecEvent["type"];
