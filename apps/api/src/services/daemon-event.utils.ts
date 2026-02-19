import type { ProtocolEvent } from "@fennec/types";
import type { ClaudeMessage } from "@fennec/daemon/shared";
import type { ThreadMessageInsert } from "./types";

// ─── Protocol Event Content Extraction ────────────────────────────────

/**
 * Extract plain text content from a ProtocolEvent.
 * Returns null for events that don't carry displayable text.
 */
export function extractProtocolContent(event: ProtocolEvent): string | null {
  switch (event.type) {
    case "text_delta":
      return event.content || null;
    case "tool_use":
      return `Tool call: ${event.name}`;
    case "tool_result":
      return event.content || null;
    case "error":
      return (
        event.message ??
        ((event as unknown as Record<string, unknown>)
          .errorMessage as string) ??
        "Unknown error"
      );
    case "status_change":
      return null;
    case "cost_report":
      return null;
    default:
      return null;
  }
}

/**
 * Extract tool calls from a list of ProtocolEvents.
 * Returns tool_use events with their id, name, and arguments.
 */
export function extractProtocolToolCalls(
  events: ProtocolEvent[],
): Array<{ id: string; name: string; arguments: Record<string, unknown> }> {
  return events
    .filter(
      (e): e is Extract<ProtocolEvent, { type: "tool_use" }> =>
        e.type === "tool_use",
    )
    .map((e) => ({ id: e.id, name: e.name, arguments: e.arguments }));
}

/**
 * Extract cost data from a list of ProtocolEvents.
 * Returns the first cost_report event's data, or null if none.
 */
export function extractProtocolCost(
  events: ProtocolEvent[],
): { inputTokens: number; outputTokens: number; model: string } | null {
  const costEvent = events.find(
    (e): e is Extract<ProtocolEvent, { type: "cost_report" }> =>
      e.type === "cost_report",
  );
  if (!costEvent) return null;
  return {
    inputTokens: costEvent.inputTokens,
    outputTokens: costEvent.outputTokens,
    model: costEvent.model,
  };
}

/**
 * Extract session ID from a list of ProtocolEvents.
 * Checks text_delta, tool_use, and status_change events.
 */
export function extractProtocolSessionId(
  events: ProtocolEvent[],
): string | null {
  for (const event of events) {
    if ("sessionId" in event && event.sessionId) {
      return event.sessionId;
    }
  }
  return null;
}

/**
 * Determine if any of the events represent a terminal state
 * (completion, error, or stop).
 */
export function isTerminalProtocolEvent(events: ProtocolEvent[]): {
  isTerminal: boolean;
  isError: boolean;
  errorMessage: string | null;
} {
  let isTerminal = false;
  let isError = false;
  let errorMessage: string | null = null;

  for (const event of events) {
    if (event.type === "status_change") {
      if (
        event.toStatus === "complete" ||
        event.toStatus === "stopped" ||
        event.toStatus === "failed" ||
        event.toStatus === "error"
      ) {
        isTerminal = true;
        if (event.toStatus === "failed" || event.toStatus === "error") {
          isError = true;
        }
      }
    }
    if (event.type === "error") {
      isTerminal = true;
      isError = true;
      errorMessage = event.message;
    }
  }

  return { isTerminal, isError, errorMessage };
}

// ─── Protocol Event → Thread Message Insert ──────────────────────────

/**
 * Convert a ProtocolEvent to a thread_message insert.
 * Returns null for events that shouldn't be stored as messages
 * (e.g. cost reports, status changes).
 */
export function protocolEventToThreadMessageInsert(
  threadId: string,
  event: ProtocolEvent,
): ThreadMessageInsert | null {
  switch (event.type) {
    case "text_delta": {
      if (!event.content) return null;
      return {
        threadId,
        role: "assistant",
        content: event.content,
        metadata: {
          type: "text_delta",
          sessionId: event.sessionId,
          protocolVersion: event.protocolVersion,
        },
      };
    }
    case "tool_use": {
      return {
        threadId,
        role: "assistant",
        content: `Tool call: ${event.name}`,
        metadata: {
          type: "tool_use",
          toolId: event.id,
          toolName: event.name,
          toolArguments: event.arguments,
          sessionId: event.sessionId,
          protocolVersion: event.protocolVersion,
        },
      };
    }
    case "tool_result": {
      if (!event.content) return null;
      return {
        threadId,
        role: "user",
        content: event.content,
        metadata: {
          type: "tool_result",
          toolUseId: event.toolUseId,
          isError: event.isError,
          protocolVersion: event.protocolVersion,
        },
      };
    }
    case "error": {
      // Support both ProtocolEvent (event.message) and ExecutionEventError (event.errorMessage)
      const errorContent =
        event.message ??
        (event as unknown as Record<string, unknown>).errorMessage ??
        "Unknown error";
      return {
        threadId,
        role: "system",
        content: errorContent as string,
        metadata: {
          type: "error",
          code:
            event.code ??
            ((event as unknown as Record<string, unknown>).errorCode as string),
          retryable: event.retryable,
          protocolVersion: event.protocolVersion,
        },
      };
    }
    case "status_change": {
      if (event.toStatus === "stopped") {
        return {
          threadId,
          role: "system",
          content: "Agent stopped by user",
          metadata: {
            type: "status_change",
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            protocolVersion: event.protocolVersion,
          },
        };
      }
      // Don't store other status changes as messages
      return null;
    }
    case "cost_report": {
      // Cost reports are metadata, not stored as messages
      return null;
    }
    default:
      return null;
  }
}

// ─── Legacy Support ──────────────────────────────────────────────────

/**
 * Convert a ClaudeMessage to a thread_message insert.
 * Returns null for message types that shouldn't be stored (e.g. system init).
 *
 * @deprecated Use protocolEventToThreadMessageInsert with normalized events instead.
 */
export function toThreadMessageInsert(
  threadId: string,
  message: ClaudeMessage,
): ThreadMessageInsert | null {
  switch (message.type) {
    case "assistant": {
      const content = extractTextContent(message.message.content);
      if (!content) return null;
      return {
        threadId,
        role: "assistant",
        content,
        metadata: {
          type: "assistant",
          session_id: message.session_id,
          parent_tool_use_id: message.parent_tool_use_id,
          raw_content: message.message.content,
        },
      };
    }
    case "user": {
      const content = extractTextContent(message.message.content);
      if (!content) return null;
      return {
        threadId,
        role: "user",
        content,
        metadata: {
          type: "user",
          session_id: message.session_id,
          parent_tool_use_id: message.parent_tool_use_id,
          raw_content: message.message.content,
        },
      };
    }
    case "result": {
      return null;
    }
    case "custom-stop": {
      return {
        threadId,
        role: "system",
        content: "Agent stopped by user",
        metadata: {
          type: "custom-stop",
          duration_ms: message.duration_ms,
        },
      };
    }
    case "custom-error": {
      return {
        threadId,
        role: "system",
        content: message.error_info ?? "Agent encountered an error",
        metadata: {
          type: "custom-error",
          duration_ms: message.duration_ms,
          error_info: message.error_info,
        },
      };
    }
    case "system": {
      return null;
    }
    default:
      return null;
  }
}

/**
 * Extract plain text from Claude message content (string or content blocks).
 *
 * @deprecated Use extractProtocolContent with normalized events instead.
 */
export function extractTextContent(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const textParts = content
      .filter(
        (block: unknown) =>
          typeof block === "object" &&
          block !== null &&
          "type" in block &&
          (block as Record<string, unknown>).type === "text",
      )
      .map((block: unknown) => (block as { text: string }).text);
    return textParts.length > 0 ? textParts.join("\n") : null;
  }
  return null;
}
