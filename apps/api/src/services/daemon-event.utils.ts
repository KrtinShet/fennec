import type { ClaudeMessage } from "@fennec/daemon/shared";
import type { ThreadMessageInsert } from "./types";

/**
 * Convert a ClaudeMessage to a thread_message insert.
 * Returns null for message types that shouldn't be stored (e.g. system init).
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
      const resultText =
        "result" in message
          ? message.result
          : "error" in message
            ? message.error
            : `Agent finished (${message.subtype})`;
      return {
        threadId,
        role: "system",
        content: resultText,
        metadata: {
          type: "result",
          subtype: message.subtype,
          is_error: message.is_error,
          duration_ms: message.duration_ms,
          session_id: message.session_id,
          ...("total_cost_usd" in message
            ? { total_cost_usd: message.total_cost_usd }
            : {}),
          ...("num_turns" in message ? { num_turns: message.num_turns } : {}),
        },
      };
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
      // System init messages carry session_id but no user-facing content
      return null;
    }
    default:
      return null;
  }
}

/**
 * Extract plain text from Claude message content (string or content blocks).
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
