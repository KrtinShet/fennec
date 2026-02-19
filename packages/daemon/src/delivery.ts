import type { IDaemonRuntime } from "./runtime.js";
import type { DaemonEventAPIBody } from "./shared.js";
import {
  RetryBackoff,
  type RetryConfig,
  DEFAULT_RETRY_CONFIG,
} from "./retry.js";
import type { MessageDeliveryEntry } from "./delivery.types.js";

/**
 * Handles batching, debouncing, and reliable delivery of daemon messages
 * to the API endpoint. Groups messages by threadChatId and retries on failure.
 *
 * NOTE: This class is not currently used by FennecDaemon, which has equivalent
 * inline delivery logic in daemon.ts (flushMessageBuffer / addMessageToBuffer).
 * This exists as a standalone, testable extraction intended to replace the
 * inline implementation once the daemon's message pipeline stabilises.
 */
export class MessageDelivery {
  private buffer: MessageDeliveryEntry[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private isFlushInProgress = false;
  private pendingFlushRequired = false;
  private retryBackoff: RetryBackoff;
  private readonly flushDelayMs: number;
  private readonly maxBufferSize: number;

  constructor(
    private runtime: IDaemonRuntime,
    {
      flushDelayMs = 1000,
      maxBufferSize = 10_000,
      retryConfig = DEFAULT_RETRY_CONFIG,
    }: {
      flushDelayMs?: number;
      maxBufferSize?: number;
      retryConfig?: RetryConfig;
    } = {},
  ) {
    this.flushDelayMs = flushDelayMs;
    this.maxBufferSize = maxBufferSize;
    this.retryBackoff = new RetryBackoff(retryConfig);
  }

  /** Add a message entry to the buffer and schedule a debounced flush */
  addMessage(entry: MessageDeliveryEntry): void {
    // Enforce buffer cap - drop oldest entries on overflow
    if (this.buffer.length >= this.maxBufferSize) {
      const overflow = this.buffer.length - this.maxBufferSize + 1;
      this.buffer.splice(0, overflow);
      this.runtime.logger.warn("Buffer overflow, dropping oldest entries", {
        dropped: overflow,
      });
    }

    this.buffer.push(entry);
    this.runtime.logger.debug("Added message to buffer", {
      bufferSize: this.buffer.length,
    });

    if (this.isFlushInProgress) {
      this.pendingFlushRequired = true;
      return;
    }

    this.scheduleFlush();
  }

  /** Immediately flush all buffered messages (used during shutdown) */
  async forceFlush(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flushMessageBuffer();
  }

  /** Number of entries currently buffered */
  get bufferSize(): number {
    return this.buffer.length;
  }

  private scheduleFlush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
    }
    this.flushTimer = setTimeout(() => {
      this.flushMessageBuffer();
    }, this.flushDelayMs);
  }

  private async flushMessageBuffer(): Promise<void> {
    if (this.isFlushInProgress) {
      this.pendingFlushRequired = true;
      return;
    }

    if (this.buffer.length === 0) return;

    this.isFlushInProgress = true;
    this.pendingFlushRequired = false;

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    const bufferCopy = [...this.buffer];
    this.buffer = [];

    // Group entries by threadChatId, preserving order
    const groupsOrdered: Array<{
      threadChatId: string;
      entries: MessageDeliveryEntry[];
    }> = [];
    const groupMap = new Map<string, MessageDeliveryEntry[]>();

    for (const entry of bufferCopy) {
      let group = groupMap.get(entry.threadChatId);
      if (!group) {
        group = [];
        groupMap.set(entry.threadChatId, group);
        groupsOrdered.push({
          threadChatId: entry.threadChatId,
          entries: group,
        });
      }
      group.push(entry);
    }

    const handledEntries = new Set<MessageDeliveryEntry>();
    let hasFailure = false;

    for (const group of groupsOrdered) {
      if (group.entries.length === 0) continue;

      const lastEntry = group.entries[group.entries.length - 1]!;
      const allMessages = group.entries.flatMap((e) => e.messages);
      const timezone =
        lastEntry.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

      const payload: DaemonEventAPIBody = {
        messages: allMessages,
        threadId: lastEntry.threadId,
        threadChatId: lastEntry.threadChatId,
        timezone,
        ...(lastEntry.traceparent
          ? { traceparent: lastEntry.traceparent }
          : {}),
      };

      try {
        await this.runtime.serverPost(payload, lastEntry.token);
        this.runtime.logger.info("Messages sent successfully", {
          messageCount: allMessages.length,
          threadChatId: group.threadChatId,
        });
        for (const entry of group.entries) {
          handledEntries.add(entry);
        }
      } catch (error) {
        hasFailure = true;
        this.retryBackoff.increment();

        // Put all remaining (unsent) entries back in the buffer
        const remainingEntries = bufferCopy.filter(
          (entry) => !handledEntries.has(entry),
        );
        this.buffer = [...remainingEntries, ...this.buffer];

        const retryInOrNull = this.retryBackoff.retryIn();
        if (retryInOrNull === null) {
          this.runtime.logger.error(
            "Max retries reached, waiting for next trigger",
            {
              error: error instanceof Error ? error.message : String(error),
              attempt: this.retryBackoff.retryAttempt,
            },
          );
        } else {
          this.runtime.logger.error("API call failed, will retry", {
            error: error instanceof Error ? error.message : String(error),
            retryIn: retryInOrNull,
            attempt: this.retryBackoff.retryAttempt,
          });
          this.pendingFlushRequired = true;
        }
        break; // Stop processing groups on failure
      }
    }

    if (!hasFailure && handledEntries.size > 0) {
      this.retryBackoff.reset();
    }

    this.isFlushInProgress = false;

    // If new messages arrived while flushing, or retry needed
    if (this.pendingFlushRequired && this.buffer.length > 0) {
      const retryInOrNull = this.retryBackoff.retryIn();
      const delay = retryInOrNull ?? this.flushDelayMs;
      this.flushTimer = setTimeout(() => {
        this.flushMessageBuffer();
      }, delay);
    }
  }
}
