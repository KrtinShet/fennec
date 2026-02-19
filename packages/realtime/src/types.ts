// ─── Channel IDs ────────────────────────────────────────────

export type ThreadChannelId = `thread:${string}`;
export type SandboxChannelId = `sandbox:${string}:${string}`;
export type UserChannelId = `user:${string}`;
export type ChannelId = ThreadChannelId | SandboxChannelId | UserChannelId;

export type ChannelType = "thread" | "sandbox" | "user";

export interface ParsedChannel {
  type: ChannelType;
  id: string;
  /** Only present for sandbox channels (e.g. sandbox:threadId:sandboxId) */
  subId?: string;
}

export function parseChannelId(raw: string): ParsedChannel | null {
  if (raw.startsWith("thread:")) {
    const id = raw.slice(7);
    if (!id) return null;
    return { type: "thread", id };
  }
  if (raw.startsWith("sandbox:")) {
    const rest = raw.slice(8);
    const sep = rest.indexOf(":");
    if (sep === -1 || sep === 0 || sep === rest.length - 1) return null;
    return {
      type: "sandbox",
      id: rest.slice(0, sep),
      subId: rest.slice(sep + 1),
    };
  }
  if (raw.startsWith("user:")) {
    const id = raw.slice(5);
    if (!id) return null;
    return { type: "user", id };
  }
  return null;
}

// ─── Thread Events ──────────────────────────────────────────

export interface AgentOutputEvent {
  type: "agent_output";
  content: string;
  messageType: "assistant" | "tool_use" | "tool_result";
  sessionId?: string;
  parentToolUseId?: string | null;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface StatusChangeEvent {
  type: "status_change";
  fromStatus: string;
  toStatus: string;
  timestamp: string;
}

export interface TurnCompleteEvent {
  type: "turn_complete";
  sessionId: string;
  messageSummary?: string;
  timestamp: string;
}

export interface MessageQueuedEvent {
  type: "message_queued";
  messageId: string;
  content: string;
  timestamp: string;
}

export type ThreadEvent =
  | AgentOutputEvent
  | StatusChangeEvent
  | TurnCompleteEvent
  | MessageQueuedEvent;

// ─── Sandbox Events ─────────────────────────────────────────

export interface SandboxStatusEvent {
  type: "sandbox_status";
  status:
    | "provisioning"
    | "booting"
    | "running"
    | "paused"
    | "hibernated"
    | "stopped"
    | "error";
  previousStatus?: string;
  timestamp: string;
}

export interface SandboxLogEvent {
  type: "sandbox_log";
  level: "info" | "warn" | "error";
  message: string;
  timestamp: string;
}

// ─── Sandbox PTY Events ─────────────────────────────────────

export interface SandboxPtyOutputEvent {
  type: "sandbox_pty_output";
  data: string;
  timestamp: string;
}

export interface SandboxPtyDisconnectedEvent {
  type: "sandbox_pty_disconnected";
  reason: "idle" | "error" | "shutdown" | "user";
  message?: string;
  timestamp: string;
}

export interface SandboxPtyConnectedEvent {
  type: "sandbox_pty_connected";
  cols: number;
  rows: number;
  timestamp: string;
}

export interface SandboxPtyInputEvent {
  type: "sandbox_pty_input";
  data: string;
}

export interface SandboxPtyResizeEvent {
  type: "sandbox_pty_resize";
  cols: number;
  rows: number;
}

export type SandboxEvent =
  | SandboxStatusEvent
  | SandboxLogEvent
  | SandboxPtyOutputEvent
  | SandboxPtyDisconnectedEvent
  | SandboxPtyConnectedEvent
  | SandboxPtyInputEvent
  | SandboxPtyResizeEvent;

// ─── User Events ────────────────────────────────────────────

export interface ThreadUpdateEvent {
  type: "thread_update";
  threadId: string;
  threadTitle?: string;
  update: Record<string, unknown>;
  timestamp: string;
}

export interface TaskUpdateEvent {
  type: "task_update";
  taskId: string;
  taskTitle?: string;
  fieldChanged: string;
  oldValue?: unknown;
  newValue?: unknown;
  timestamp: string;
}

export interface SprintUpdateEvent {
  type: "sprint_update";
  sprintId: string;
  sprintName?: string;
  status: string;
  timestamp: string;
}

export interface NotificationEvent {
  type: "notification";
  title: string;
  message: string;
  level: "info" | "warn" | "error";
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface QueryInvalidationUserEvent {
  type: "query_invalidation";
  queryKeys: string[][];
  timestamp: string;
}

export type UserEvent =
  | ThreadUpdateEvent
  | TaskUpdateEvent
  | SprintUpdateEvent
  | NotificationEvent
  | QueryInvalidationUserEvent;

// ─── Realtime Message Wrapper ───────────────────────────────

export type RealtimeEvent = ThreadEvent | SandboxEvent | UserEvent;

export interface RealtimeMessage<T = RealtimeEvent> {
  channel: ChannelId;
  event: T;
  timestamp: string;
}
