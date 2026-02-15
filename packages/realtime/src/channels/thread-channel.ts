import type { ChannelManager } from "../channel-manager";
import type {
  ChannelId,
  AgentOutputEvent,
  StatusChangeEvent,
  TurnCompleteEvent,
  MessageQueuedEvent,
} from "../types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidThreadId(threadId: string): boolean {
  return UUID_RE.test(threadId);
}

/**
 * Broadcast an agent output event to all subscribers of a thread channel.
 */
export function broadcastAgentOutput(
  channelManager: ChannelManager,
  threadId: string,
  content: string,
  messageType: "assistant" | "tool_use" | "tool_result",
  options?: {
    sessionId?: string;
    parentToolUseId?: string | null;
    metadata?: Record<string, unknown>;
  },
): void {
  if (!isValidThreadId(threadId)) {
    console.warn(`[realtime] invalid threadId: ${threadId}`);
    return;
  }
  const event: AgentOutputEvent = {
    type: "agent_output",
    content,
    messageType,
    ...(options?.sessionId && { sessionId: options.sessionId }),
    ...(options?.parentToolUseId !== undefined && {
      parentToolUseId: options.parentToolUseId,
    }),
    ...(options?.metadata && { metadata: options.metadata }),
    timestamp: new Date().toISOString(),
  };

  channelManager.broadcast(`thread:${threadId}` as ChannelId, event);
}

/**
 * Broadcast a status change event to all subscribers of a thread channel.
 */
export function broadcastStatusChange(
  channelManager: ChannelManager,
  threadId: string,
  fromStatus: string,
  toStatus: string,
): void {
  if (!isValidThreadId(threadId)) {
    console.warn(`[realtime] invalid threadId: ${threadId}`);
    return;
  }
  const event: StatusChangeEvent = {
    type: "status_change",
    fromStatus,
    toStatus,
    timestamp: new Date().toISOString(),
  };

  channelManager.broadcast(`thread:${threadId}` as ChannelId, event);
}

/**
 * Broadcast a turn complete event to all subscribers of a thread channel.
 */
export function broadcastTurnComplete(
  channelManager: ChannelManager,
  threadId: string,
  sessionId: string,
  messageSummary?: string,
): void {
  if (!isValidThreadId(threadId)) {
    console.warn(`[realtime] invalid threadId: ${threadId}`);
    return;
  }
  const event: TurnCompleteEvent = {
    type: "turn_complete",
    sessionId,
    ...(messageSummary && { messageSummary }),
    timestamp: new Date().toISOString(),
  };

  channelManager.broadcast(`thread:${threadId}` as ChannelId, event);
}

/**
 * Broadcast a message_queued event when a user message is queued
 * because the agent is currently working.
 */
export function broadcastMessageQueued(
  channelManager: ChannelManager,
  threadId: string,
  messageId: string,
  content: string,
): void {
  if (!isValidThreadId(threadId)) {
    console.warn(`[realtime] invalid threadId: ${threadId}`);
    return;
  }
  const event: MessageQueuedEvent = {
    type: "message_queued",
    messageId,
    content,
    timestamp: new Date().toISOString(),
  };

  channelManager.broadcast(`thread:${threadId}` as ChannelId, event);
}
