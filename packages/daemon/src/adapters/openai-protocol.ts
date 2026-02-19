import type {
  AgentRuntime,
  AgentCapabilities,
  AgentInput,
  ProtocolEvent,
  HealthStatus,
} from "@fennec/types";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";

// ─── OpenAI SSE Event Types ─────────────────────────────────────────

interface OpenAISSEEvent {
  type: string;
  [key: string]: unknown;
}

// ─── OpenAI Agents Adapter ──────────────────────────────────────────

/**
 * OpenAI Agents adapter implementing the AgentRuntime interface.
 * Calls the OpenAI Responses API with streaming and translates
 * SSE events into ProtocolEvents.
 *
 * Gated behind FENNEC_OPENAI_AGENTS_ENABLED=true.
 */
export class OpenAIAgentsAdapter implements AgentRuntime {
  private apiKey: string;
  private activeRequests = new Map<string, AbortController>();

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  getCapabilities(): AgentCapabilities {
    return {
      streaming: true,
      toolUse: true,
      imageInput: true,
      codeExecution: false,
      mcpSupport: false,
      supportedModels: ["gpt-4o", "gpt-4o-mini", "o3", "o3-mini"],
    };
  }

  async checkHealth(): Promise<HealthStatus> {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      return {
        healthy: res.ok,
        latencyMs: Date.now() - start,
        lastChecked: new Date(),
        error: res.ok ? undefined : `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        healthy: false,
        latencyMs: Date.now() - start,
        lastChecked: new Date(),
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async *spawn(input: AgentInput): AsyncIterable<ProtocolEvent> {
    const sessionId = `openai-${Date.now()}`;
    const controller = new AbortController();
    this.activeRequests.set(sessionId, controller);

    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: input.config.model || "gpt-4o",
          instructions: input.systemPrompt,
          input: input.messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          stream: true,
          tools: input.tools.map((t) => ({
            type: "function",
            name: t.name,
            description: t.description,
            parameters: t.inputSchema,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        yield {
          type: "error",
          protocolVersion: AGENT_PROTOCOL_VERSION,
          code: `http_${response.status}`,
          message: errorText,
          retryable: response.status >= 500,
        };
        return;
      }

      if (!response.body) {
        yield {
          type: "error",
          protocolVersion: AGENT_PROTOCOL_VERSION,
          code: "no_body",
          message: "Response has no body",
          retryable: false,
        };
        return;
      }

      // Emit status change
      yield {
        type: "status_change",
        protocolVersion: AGENT_PROTOCOL_VERSION,
        fromStatus: "idle",
        toStatus: "running",
        sessionId,
      };

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const events = parseOpenAIAgentsSSE(line);
          if (events) {
            for (const event of events) {
              yield event;
            }
          }
        }
      }

      // Process remaining buffer
      if (buffer.trim()) {
        const events = parseOpenAIAgentsSSE(buffer);
        if (events) {
          for (const event of events) {
            yield event;
          }
        }
      }

      yield {
        type: "status_change",
        protocolVersion: AGENT_PROTOCOL_VERSION,
        fromStatus: "running",
        toStatus: "complete",
        sessionId,
      };
    } finally {
      this.activeRequests.delete(sessionId);
    }
  }

  async kill(sessionId: string): Promise<void> {
    const controller = this.activeRequests.get(sessionId);
    if (controller) {
      controller.abort();
      this.activeRequests.delete(sessionId);
    }
  }
}

// ─── SSE Parser ─────────────────────────────────────────────────────

/**
 * Parse an OpenAI Agents/Responses API SSE line into ProtocolEvents.
 * Handles events like response.output_item.added, response.content_part.delta,
 * response.completed, etc.
 */
export function parseOpenAIAgentsSSE(line: string): ProtocolEvent[] | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed === "data: [DONE]") return null;

  const jsonStr = trimmed.startsWith("data: ") ? trimmed.slice(6) : trimmed;

  let parsed: OpenAISSEEvent;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }

  const events: ProtocolEvent[] = [];
  const eventType = parsed.type as string;

  switch (eventType) {
    // Text content delta
    case "response.output_text.delta": {
      const delta = parsed.delta as string | undefined;
      if (delta) {
        events.push({
          type: "text_delta",
          protocolVersion: AGENT_PROTOCOL_VERSION,
          content: delta,
        });
      }
      break;
    }

    // Content part delta (alternative format)
    case "response.content_part.delta": {
      const delta = parsed.delta as string | undefined;
      if (delta) {
        events.push({
          type: "text_delta",
          protocolVersion: AGENT_PROTOCOL_VERSION,
          content: delta,
        });
      }
      break;
    }

    // Output item added (could be a function call)
    case "response.output_item.added": {
      const item = parsed.item as Record<string, unknown> | undefined;
      if (item?.type === "function_call") {
        events.push({
          type: "tool_use",
          protocolVersion: AGENT_PROTOCOL_VERSION,
          id: (item.call_id as string) ?? `fc-${Date.now()}`,
          name: (item.name as string) ?? "unknown",
          arguments: parseJsonSafe(item.arguments),
        });
      }
      break;
    }

    // Function call arguments delta
    case "response.function_call_arguments.delta": {
      // Accumulate — we emit the full tool_use on output_item.added
      break;
    }

    // Response completed
    case "response.completed": {
      const response = parsed.response as Record<string, unknown> | undefined;
      if (response) {
        const usage = response.usage as Record<string, unknown> | undefined;
        if (usage) {
          events.push({
            type: "cost_report",
            protocolVersion: AGENT_PROTOCOL_VERSION,
            inputTokens: (usage.input_tokens as number) ?? 0,
            outputTokens: (usage.output_tokens as number) ?? 0,
            model: (response.model as string) ?? "openai",
          });
        }
      }
      break;
    }

    // Error
    case "error": {
      const error = parsed.error as Record<string, unknown> | undefined;
      events.push({
        type: "error",
        protocolVersion: AGENT_PROTOCOL_VERSION,
        code: (error?.code as string) ?? "openai_error",
        message:
          (error?.message as string) ??
          (parsed.message as string) ??
          "Unknown OpenAI error",
        retryable: false,
      });
      break;
    }

    default:
      // Unknown event type — skip
      return null;
  }

  return events.length > 0 ? events : null;
}

// ─── Helpers ────────────────────────────────────────────────────────

function parseJsonSafe(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return { raw: value };
    }
  }
  if (typeof value === "object" && value !== null) {
    return value as Record<string, unknown>;
  }
  return {};
}

// ─── Feature flag registration ──────────────────────────────────────

/**
 * Check if the OpenAI Agents adapter should be enabled and return
 * a factory function if so. Returns null if disabled.
 */
export function createOpenAIAgentsFactory():
  | (() => OpenAIAgentsAdapter)
  | null {
  const enabled = process.env.FENNEC_OPENAI_AGENTS_ENABLED;
  if (enabled !== "true" && enabled !== "1") {
    return null;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "FENNEC_OPENAI_AGENTS_ENABLED is set but OPENAI_API_KEY is missing",
    );
  }

  return () => new OpenAIAgentsAdapter(apiKey);
}
