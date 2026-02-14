import type { ClaudeMessage, AIAgent } from "./shared.js";

/**
 * Entry stored in the message buffer before flushing to the API.
 * Represents a single message with its associated metadata.
 */
export type MessageBufferEntry = {
  message: ClaudeMessage;
  agent: AIAgent | null;
  threadId: string;
  threadChatId: string;
  token: string;
};

/**
 * Watchdog timer interface for monitoring idle periods.
 */
export interface IdleWatchdog {
  reset: () => void;
  clear: () => void;
  hasFired: () => boolean;
}
