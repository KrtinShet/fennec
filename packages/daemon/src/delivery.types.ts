import type { ClaudeMessage } from "./shared.js";

/**
 * Batched entry for message delivery to API.
 * Groups multiple messages by threadChatId for efficient delivery.
 */
export interface MessageDeliveryEntry {
  threadId: string;
  threadChatId: string;
  messages: ClaudeMessage[];
  token: string;
  timezone?: string;
  /** W3C traceparent header for distributed tracing. */
  traceparent?: string;
}
