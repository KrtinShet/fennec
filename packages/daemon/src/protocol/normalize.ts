import type { ProtocolEvent } from "@fennec/types";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";
import { protocolEventSchema } from "./schema.js";

// ─── Protocol Event Constructors ─────────────────────────────────────

function textDelta(content: string, sessionId?: string): ProtocolEvent {
  return {
    type: "text_delta",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    content,
    sessionId,
  };
}

function toolUse(
  id: string,
  name: string,
  args: Record<string, unknown>,
  sessionId?: string,
): ProtocolEvent {
  return {
    type: "tool_use",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    id,
    name,
    arguments: args,
    sessionId,
  };
}

function toolResult(
  toolUseId: string,
  content: string,
  isError: boolean,
): ProtocolEvent {
  return {
    type: "tool_result",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    toolUseId,
    content,
    isError,
  };
}

function protocolError(
  code: string,
  message: string,
  retryable: boolean,
): ProtocolEvent {
  return {
    type: "error",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    code,
    message,
    retryable,
  };
}

function costReport(
  inputTokens: number,
  outputTokens: number,
  model: string,
): ProtocolEvent {
  return {
    type: "cost_report",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    inputTokens,
    outputTokens,
    model,
  };
}

function statusChange(
  fromStatus: string,
  toStatus: string,
  sessionId?: string,
): ProtocolEvent {
  return {
    type: "status_change",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    fromStatus,
    toStatus,
    sessionId,
  };
}

// ─── Claude stream-json normalizer ───────────────────────────────────

/**
 * Normalize a single Claude CLI stream-json line into ProtocolEvents.
 * Returns null for unparseable or irrelevant lines.
 */
export function normalizeClaudeOutput(line: string): ProtocolEvent[] | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  const type = parsed.type as string;
  if (!type) return null;

  const events: ProtocolEvent[] = [];

  switch (type) {
    case "system": {
      if (parsed.subtype === "init") {
        events.push(
          statusChange("idle", "running", parsed.session_id as string),
        );
      }
      break;
    }

    case "assistant": {
      const message = parsed.message as {
        content: Array<Record<string, unknown>>;
      };
      const sid = parsed.session_id as string | undefined;
      if (message?.content && Array.isArray(message.content)) {
        for (const block of message.content) {
          if (block.type === "text" && typeof block.text === "string") {
            events.push(textDelta(block.text, sid));
          } else if (block.type === "tool_use") {
            events.push(
              toolUse(
                block.id as string,
                block.name as string,
                (block.input as Record<string, unknown>) ?? {},
                sid,
              ),
            );
          }
        }
      }
      break;
    }

    case "user": {
      const message = parsed.message as {
        content: Array<Record<string, unknown>>;
      };
      if (message?.content && Array.isArray(message.content)) {
        for (const block of message.content) {
          if (block.type === "tool_result") {
            const content =
              typeof block.content === "string"
                ? block.content
                : JSON.stringify(block.content);
            events.push(
              toolResult(
                block.tool_use_id as string,
                content,
                (block.is_error as boolean) ?? false,
              ),
            );
          }
        }
      }
      break;
    }

    case "result": {
      const subtype = parsed.subtype as string;
      // Cost report
      if (
        "total_cost_usd" in parsed &&
        typeof parsed.total_cost_usd === "number"
      ) {
        events.push(costReport(0, 0, "claude"));
      }
      // Error results
      if (parsed.is_error) {
        const msg =
          subtype === "error_during_execution"
            ? (parsed.error as string)
            : subtype === "error_max_turns"
              ? "Max turns exceeded"
              : "Unknown error";
        events.push(protocolError(subtype, msg, subtype === "error_max_turns"));
      }
      // Success text
      if (subtype === "success" && typeof parsed.result === "string") {
        events.push(textDelta(parsed.result, parsed.session_id as string));
      }
      break;
    }

    case "custom-stop": {
      events.push(statusChange("running", "stopped"));
      break;
    }

    case "custom-error": {
      events.push(
        protocolError(
          "agent_error",
          (parsed.error_info as string) ?? "Agent encountered an error",
          false,
        ),
      );
      events.push(statusChange("running", "error"));
      break;
    }

    default:
      return null;
  }

  return events.length > 0 ? events : null;
}

// ─── OpenAI SSE normalizer ───────────────────────────────────────────

/**
 * Normalize an OpenAI Server-Sent Event line into ProtocolEvents.
 * Handles the `data: {...}` SSE format from OpenAI's streaming API.
 * Returns null for unparseable or irrelevant lines.
 */
export function normalizeOpenAISSE(line: string): ProtocolEvent[] | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed === "data: [DONE]") return null;

  // Strip SSE prefix
  const jsonStr = trimmed.startsWith("data: ") ? trimmed.slice(6) : trimmed;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }

  const events: ProtocolEvent[] = [];
  const object = parsed.object as string | undefined;

  // Chat completion chunk (streaming)
  if (object === "chat.completion.chunk" || parsed.choices !== undefined) {
    const choices = parsed.choices as
      | Array<Record<string, unknown>>
      | undefined;
    if (!choices || choices.length === 0) return null;

    for (const choice of choices) {
      const delta = choice.delta as Record<string, unknown> | undefined;
      const finishReason = choice.finish_reason as string | null | undefined;

      if (delta) {
        // Text content
        if (typeof delta.content === "string" && delta.content.length > 0) {
          events.push(textDelta(delta.content));
        }

        // Tool calls
        const toolCalls = delta.tool_calls as
          | Array<Record<string, unknown>>
          | undefined;
        if (toolCalls) {
          for (const tc of toolCalls) {
            const fn = tc.function as Record<string, unknown> | undefined;
            if (fn?.name) {
              let args: Record<string, unknown> = {};
              if (typeof fn.arguments === "string") {
                try {
                  args = JSON.parse(fn.arguments);
                } catch {
                  args = { raw: fn.arguments };
                }
              }
              events.push(
                toolUse(
                  (tc.id as string) ?? `tc-${Date.now()}`,
                  fn.name as string,
                  args,
                ),
              );
            }
          }
        }
      }

      // Finish reason
      if (finishReason === "stop") {
        events.push(statusChange("running", "complete"));
      } else if (finishReason === "length") {
        events.push(protocolError("max_tokens", "Max tokens exceeded", true));
      } else if (finishReason === "tool_calls") {
        // Tool calls finish reason — no error, agent is invoking tools
      }
    }

    // Usage info (token counts)
    const usage = parsed.usage as Record<string, unknown> | undefined;
    if (usage) {
      events.push(
        costReport(
          (usage.prompt_tokens as number) ?? 0,
          (usage.completion_tokens as number) ?? 0,
          (parsed.model as string) ?? "openai",
        ),
      );
    }
  }

  // Error response
  if (parsed.error) {
    const err = parsed.error as Record<string, unknown>;
    events.push(
      protocolError(
        (err.code as string) ?? "api_error",
        (err.message as string) ?? "Unknown OpenAI error",
        false,
      ),
    );
  }

  return events.length > 0 ? events : null;
}

// ─── Gemini streaming normalizer ─────────────────────────────────────

/**
 * Normalize a Gemini streaming response line into ProtocolEvents.
 * Handles Gemini's GenerateContent streaming format.
 * Returns null for unparseable or irrelevant lines.
 */
export function normalizeGeminiStream(line: string): ProtocolEvent[] | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Gemini streaming uses JSON lines, sometimes prefixed with "data: "
  const jsonStr = trimmed.startsWith("data: ") ? trimmed.slice(6) : trimmed;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }

  const events: ProtocolEvent[] = [];

  // Gemini streaming response with candidates
  const candidates = parsed.candidates as
    | Array<Record<string, unknown>>
    | undefined;
  if (candidates) {
    for (const candidate of candidates) {
      const content = candidate.content as Record<string, unknown> | undefined;
      const finishReason = candidate.finishReason as string | undefined;

      if (content) {
        const parts = content.parts as
          | Array<Record<string, unknown>>
          | undefined;
        if (parts) {
          for (const part of parts) {
            // Text part
            if (typeof part.text === "string") {
              events.push(textDelta(part.text));
            }
            // Function call part
            if (part.functionCall) {
              const fc = part.functionCall as Record<string, unknown>;
              events.push(
                toolUse(
                  `gemini-${Date.now()}`,
                  fc.name as string,
                  (fc.args as Record<string, unknown>) ?? {},
                ),
              );
            }
            // Function response part
            if (part.functionResponse) {
              const fr = part.functionResponse as Record<string, unknown>;
              const responseContent = fr.response
                ? JSON.stringify(fr.response)
                : "";
              events.push(
                toolResult(fr.name as string, responseContent, false),
              );
            }
          }
        }
      }

      if (finishReason === "STOP") {
        events.push(statusChange("running", "complete"));
      } else if (finishReason === "MAX_TOKENS") {
        events.push(protocolError("max_tokens", "Max tokens exceeded", true));
      } else if (finishReason === "SAFETY") {
        events.push(
          protocolError(
            "safety_filter",
            "Response blocked by safety filter",
            false,
          ),
        );
      }
    }
  }

  // Usage metadata
  const usageMetadata = parsed.usageMetadata as
    | Record<string, unknown>
    | undefined;
  if (usageMetadata) {
    events.push(
      costReport(
        (usageMetadata.promptTokenCount as number) ?? 0,
        (usageMetadata.candidatesTokenCount as number) ?? 0,
        (parsed.modelVersion as string) ?? "gemini",
      ),
    );
  }

  // Error response
  if (parsed.error) {
    const err = parsed.error as Record<string, unknown>;
    events.push(
      protocolError(
        String(err.code ?? "api_error"),
        (err.message as string) ?? "Unknown Gemini error",
        false,
      ),
    );
  }

  return events.length > 0 ? events : null;
}

// ─── Validation ──────────────────────────────────────────────────────

/**
 * Validate that a ProtocolEvent conforms to the Zod schema.
 * Returns the validated event or null if invalid.
 */
export function validateProtocolEvent(
  event: ProtocolEvent,
): ProtocolEvent | null {
  const result = protocolEventSchema.safeParse(event);
  return result.success ? result.data : null;
}
