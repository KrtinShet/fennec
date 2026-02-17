import type { ChannelManager } from "../channel-manager";
import type {
  ChannelId,
  ThreadUpdateEvent,
  TaskUpdateEvent,
  SprintUpdateEvent,
  NotificationEvent,
} from "../types";

// ─── Debounce ────────────────────────────────────────────────
const lastBroadcast = new Map<string, number>();
const DEBOUNCE_MS = 1_000;
const CLEANUP_INTERVAL_MS = 5 * 60_000; // 5 minutes
const ENTRY_TTL_MS = 5 * 60_000; // 5 minutes

// Periodic cleanup to prevent unbounded Map growth
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamp] of lastBroadcast.entries()) {
    if (now - timestamp > ENTRY_TTL_MS) {
      lastBroadcast.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);

function shouldBroadcast(key: string): boolean {
  const now = Date.now();
  const last = lastBroadcast.get(key);
  if (last && now - last < DEBOUNCE_MS) return false;
  lastBroadcast.set(key, now);
  return true;
}

export function broadcastThreadUpdate(
  channelManager: ChannelManager,
  userId: string,
  threadId: string,
  update: Record<string, unknown>,
  threadTitle?: string,
): void {
  if (!shouldBroadcast(`thread:${threadId}`)) return;
  const event: ThreadUpdateEvent = {
    type: "thread_update",
    threadId,
    threadTitle,
    update,
    timestamp: new Date().toISOString(),
  };
  try {
    channelManager.broadcast(`user:${userId}` as ChannelId, event);
  } catch {
    // fire-and-forget — never block callers
  }
}

export function broadcastTaskUpdate(
  channelManager: ChannelManager,
  userId: string,
  taskId: string,
  fieldChanged: string,
  options?: { taskTitle?: string; oldValue?: unknown; newValue?: unknown },
): void {
  if (!shouldBroadcast(`task:${taskId}`)) return;
  const event: TaskUpdateEvent = {
    type: "task_update",
    taskId,
    taskTitle: options?.taskTitle,
    fieldChanged,
    oldValue: options?.oldValue,
    newValue: options?.newValue,
    timestamp: new Date().toISOString(),
  };
  try {
    channelManager.broadcast(`user:${userId}` as ChannelId, event);
  } catch {
    // fire-and-forget
  }
}

export function broadcastSprintUpdate(
  channelManager: ChannelManager,
  userId: string,
  sprintId: string,
  status: string,
  sprintName?: string,
): void {
  if (!shouldBroadcast(`sprint:${sprintId}`)) return;
  const event: SprintUpdateEvent = {
    type: "sprint_update",
    sprintId,
    sprintName,
    status,
    timestamp: new Date().toISOString(),
  };
  try {
    channelManager.broadcast(`user:${userId}` as ChannelId, event);
  } catch {
    // fire-and-forget
  }
}

export function broadcastNotification(
  channelManager: ChannelManager,
  userId: string,
  notification: {
    title: string;
    message: string;
    level?: "info" | "warn" | "error";
    metadata?: Record<string, unknown>;
  },
): void {
  const event: NotificationEvent = {
    type: "notification",
    title: notification.title,
    message: notification.message,
    level: notification.level ?? "info",
    metadata: notification.metadata,
    timestamp: new Date().toISOString(),
  };
  try {
    channelManager.broadcast(`user:${userId}` as ChannelId, event);
  } catch {
    // fire-and-forget
  }
}

export function broadcastToWorkspaceMembers(
  channelManager: ChannelManager,
  memberUserIds: string[],
  event:
    | ThreadUpdateEvent
    | TaskUpdateEvent
    | SprintUpdateEvent
    | NotificationEvent,
): void {
  for (const userId of memberUserIds) {
    try {
      channelManager.broadcast(`user:${userId}` as ChannelId, event);
    } catch {
      // fire-and-forget
    }
  }
}

export function broadcastNewMessage(
  channelManager: ChannelManager,
  userId: string,
  threadId: string,
  preview: string,
  threadTitle?: string,
): void {
  if (!shouldBroadcast(`msg:${threadId}`)) return;
  const event: NotificationEvent = {
    type: "notification",
    title: threadTitle ? `New message in ${threadTitle}` : "New message",
    message: preview.slice(0, 200),
    level: "info",
    metadata: { threadId, notificationType: "new_message" },
    timestamp: new Date().toISOString(),
  };
  try {
    channelManager.broadcast(`user:${userId}` as ChannelId, event);
  } catch {
    // fire-and-forget
  }
}
