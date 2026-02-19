import { describe, it, expect } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";
import type { ProtocolEvent } from "@fennec/types";
import {
  normalizeClaudeOutput,
  normalizeOpenAISSE,
  normalizeGeminiStream,
  validateProtocolEvent,
} from "../protocol/normalize.js";

// ─── Claude normalizer ──────────────────────────────────────────────

describe("normalizeClaudeOutput", () => {
  it("should return null for empty/blank lines", () => {
    expect(normalizeClaudeOutput("")).toBeNull();
    expect(normalizeClaudeOutput("   ")).toBeNull();
  });

  it("should return null for invalid JSON", () => {
    expect(normalizeClaudeOutput("not json")).toBeNull();
    expect(normalizeClaudeOutput("{broken")).toBeNull();
  });

  it("should normalize system init to status_change", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "system",
        subtype: "init",
        session_id: "sess-1",
        tools: ["Read", "Bash"],
        mcp_servers: [],
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("status_change");
    if (ev.type === "status_change") {
      expect(ev.fromStatus).toBe("idle");
      expect(ev.toStatus).toBe("running");
      expect(ev.sessionId).toBe("sess-1");
    }
  });

  it("should normalize assistant text to text_delta", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "assistant",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Hello world" }],
        },
        session_id: "sess-1",
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("text_delta");
    if (ev.type === "text_delta") {
      expect(ev.content).toBe("Hello world");
      expect(ev.sessionId).toBe("sess-1");
      expect(ev.protocolVersion).toBe(AGENT_PROTOCOL_VERSION);
    }
  });

  it("should normalize assistant tool_use", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "assistant",
        message: {
          role: "assistant",
          content: [
            {
              type: "tool_use",
              id: "t1",
              name: "Read",
              input: { file_path: "/foo" },
            },
          ],
        },
        session_id: "sess-1",
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("tool_use");
    if (ev.type === "tool_use") {
      expect(ev.id).toBe("t1");
      expect(ev.name).toBe("Read");
      expect(ev.arguments).toEqual({ file_path: "/foo" });
    }
  });

  it("should normalize user tool_result", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "user",
        message: {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "t1",
              content: "file contents",
              is_error: false,
            },
          ],
        },
        session_id: "sess-1",
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("tool_result");
    if (ev.type === "tool_result") {
      expect(ev.toolUseId).toBe("t1");
      expect(ev.content).toBe("file contents");
      expect(ev.isError).toBe(false);
    }
  });

  it("should normalize result success to cost_report + text_delta", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "result",
        subtype: "success",
        total_cost_usd: 0.05,
        duration_ms: 5000,
        duration_api_ms: 4000,
        is_error: false,
        num_turns: 3,
        result: "Task done",
        session_id: "sess-1",
      }),
    );

    expect(events).not.toBeNull();
    const types = events!.map((e) => e.type);
    expect(types).toContain("cost_report");
    expect(types).toContain("text_delta");
  });

  it("should normalize result error to error event", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "result",
        subtype: "error_during_execution",
        is_error: true,
        duration_ms: 1000,
        num_turns: 1,
        error: "Something broke",
        session_id: "sess-1",
      }),
    );

    expect(events).not.toBeNull();
    const errEvt = events!.find((e) => e.type === "error")!;
    if (errEvt.type === "error") {
      expect(errEvt.code).toBe("error_during_execution");
      expect(errEvt.message).toBe("Something broke");
      expect(errEvt.retryable).toBe(false);
    }
  });

  it("should normalize custom-stop to status_change", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "custom-stop",
        session_id: null,
        duration_ms: 1000,
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("status_change");
    if (ev.type === "status_change") {
      expect(ev.toStatus).toBe("stopped");
    }
  });

  it("should normalize custom-error to error + status_change", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "custom-error",
        session_id: null,
        duration_ms: 1000,
        error_info: "Process crashed",
      }),
    );

    expect(events).not.toBeNull();
    expect(events!.length).toBe(2);
    expect(events![0]!.type).toBe("error");
    expect(events![1]!.type).toBe("status_change");
  });

  it("should handle multiple content blocks in single assistant event", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "assistant",
        message: {
          role: "assistant",
          content: [
            { type: "text", text: "Let me check." },
            {
              type: "tool_use",
              id: "t2",
              name: "Bash",
              input: { command: "ls" },
            },
          ],
        },
        session_id: "sess-2",
      }),
    );

    expect(events).toHaveLength(2);
    expect(events![0]!.type).toBe("text_delta");
    expect(events![1]!.type).toBe("tool_use");
  });

  it("should validate all produced events against Zod schema", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({
        type: "assistant",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "hello" }],
        },
        session_id: "sess-1",
      }),
    );

    for (const event of events!) {
      const validated = validateProtocolEvent(event);
      expect(validated).not.toBeNull();
    }
  });
});

// ─── OpenAI normalizer ──────────────────────────────────────────────

describe("normalizeOpenAISSE", () => {
  it("should return null for empty lines and [DONE]", () => {
    expect(normalizeOpenAISSE("")).toBeNull();
    expect(normalizeOpenAISSE("data: [DONE]")).toBeNull();
  });

  it("should return null for invalid JSON", () => {
    expect(normalizeOpenAISSE("data: not json")).toBeNull();
  });

  it("should normalize chat completion chunk with text content", () => {
    const events = normalizeOpenAISSE(
      `data: ${JSON.stringify({
        object: "chat.completion.chunk",
        choices: [{ delta: { content: "Hello" }, finish_reason: null }],
      })}`,
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("text_delta");
    if (ev.type === "text_delta") {
      expect(ev.content).toBe("Hello");
    }
  });

  it("should normalize tool calls", () => {
    const events = normalizeOpenAISSE(
      `data: ${JSON.stringify({
        object: "chat.completion.chunk",
        choices: [
          {
            delta: {
              tool_calls: [
                {
                  id: "call-1",
                  function: {
                    name: "get_weather",
                    arguments: '{"city":"NYC"}',
                  },
                },
              ],
            },
            finish_reason: null,
          },
        ],
      })}`,
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("tool_use");
    if (ev.type === "tool_use") {
      expect(ev.name).toBe("get_weather");
      expect(ev.arguments).toEqual({ city: "NYC" });
    }
  });

  it("should normalize finish_reason stop to status_change", () => {
    const events = normalizeOpenAISSE(
      `data: ${JSON.stringify({
        object: "chat.completion.chunk",
        choices: [{ delta: {}, finish_reason: "stop" }],
      })}`,
    );

    expect(events).toHaveLength(1);
    expect(events![0]!.type).toBe("status_change");
  });

  it("should normalize usage info to cost_report", () => {
    const events = normalizeOpenAISSE(
      `data: ${JSON.stringify({
        object: "chat.completion.chunk",
        choices: [{ delta: { content: "Hi" }, finish_reason: null }],
        usage: { prompt_tokens: 100, completion_tokens: 50 },
        model: "gpt-4",
      })}`,
    );

    expect(events).not.toBeNull();
    const costEvt = events!.find((e) => e.type === "cost_report");
    expect(costEvt).toBeDefined();
    if (costEvt?.type === "cost_report") {
      expect(costEvt.inputTokens).toBe(100);
      expect(costEvt.outputTokens).toBe(50);
      expect(costEvt.model).toBe("gpt-4");
    }
  });

  it("should normalize error response", () => {
    const events = normalizeOpenAISSE(
      JSON.stringify({
        error: { code: "rate_limit", message: "Too many requests" },
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("error");
    if (ev.type === "error") {
      expect(ev.code).toBe("rate_limit");
      expect(ev.message).toBe("Too many requests");
    }
  });

  it("should handle SSE without data: prefix", () => {
    const events = normalizeOpenAISSE(
      JSON.stringify({
        object: "chat.completion.chunk",
        choices: [{ delta: { content: "test" }, finish_reason: null }],
      }),
    );

    expect(events).toHaveLength(1);
    expect(events![0]!.type).toBe("text_delta");
  });
});

// ─── Gemini normalizer ──────────────────────────────────────────────

describe("normalizeGeminiStream", () => {
  it("should return null for empty lines", () => {
    expect(normalizeGeminiStream("")).toBeNull();
  });

  it("should return null for invalid JSON", () => {
    expect(normalizeGeminiStream("not json")).toBeNull();
  });

  it("should normalize text part to text_delta", () => {
    const events = normalizeGeminiStream(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: "Hello from Gemini" }] } }],
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("text_delta");
    if (ev.type === "text_delta") {
      expect(ev.content).toBe("Hello from Gemini");
    }
  });

  it("should normalize function call to tool_use", () => {
    const events = normalizeGeminiStream(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  functionCall: {
                    name: "search",
                    args: { query: "weather" },
                  },
                },
              ],
            },
          },
        ],
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("tool_use");
    if (ev.type === "tool_use") {
      expect(ev.name).toBe("search");
      expect(ev.arguments).toEqual({ query: "weather" });
    }
  });

  it("should normalize STOP finish reason to status_change", () => {
    const events = normalizeGeminiStream(
      JSON.stringify({
        candidates: [
          {
            content: { parts: [{ text: "done" }] },
            finishReason: "STOP",
          },
        ],
      }),
    );

    expect(events).not.toBeNull();
    const statusEvt = events!.find((e) => e.type === "status_change");
    expect(statusEvt).toBeDefined();
    if (statusEvt?.type === "status_change") {
      expect(statusEvt.toStatus).toBe("complete");
    }
  });

  it("should normalize SAFETY finish reason to error", () => {
    const events = normalizeGeminiStream(
      JSON.stringify({
        candidates: [{ finishReason: "SAFETY" }],
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("error");
    if (ev.type === "error") {
      expect(ev.code).toBe("safety_filter");
    }
  });

  it("should normalize usage metadata to cost_report", () => {
    const events = normalizeGeminiStream(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: "hi" }] } }],
        usageMetadata: {
          promptTokenCount: 50,
          candidatesTokenCount: 20,
        },
        modelVersion: "gemini-2.5-pro",
      }),
    );

    expect(events).not.toBeNull();
    const costEvt = events!.find((e) => e.type === "cost_report");
    expect(costEvt).toBeDefined();
    if (costEvt?.type === "cost_report") {
      expect(costEvt.inputTokens).toBe(50);
      expect(costEvt.outputTokens).toBe(20);
      expect(costEvt.model).toBe("gemini-2.5-pro");
    }
  });

  it("should normalize error response", () => {
    const events = normalizeGeminiStream(
      JSON.stringify({
        error: { code: 429, message: "Rate limit exceeded" },
      }),
    );

    expect(events).toHaveLength(1);
    const ev = events![0]!;
    expect(ev.type).toBe("error");
    if (ev.type === "error") {
      expect(ev.code).toBe("429");
      expect(ev.message).toBe("Rate limit exceeded");
    }
  });

  it("should handle data: prefix", () => {
    const events = normalizeGeminiStream(
      `data: ${JSON.stringify({
        candidates: [{ content: { parts: [{ text: "test" }] } }],
      })}`,
    );

    expect(events).toHaveLength(1);
    expect(events![0]!.type).toBe("text_delta");
  });
});

// ─── Malformed input graceful degradation ────────────────────────────

describe("graceful degradation on malformed input", () => {
  it("normalizeClaudeOutput handles missing content array", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({ type: "assistant", message: {} }),
    );
    expect(events).toBeNull();
  });

  it("normalizeOpenAISSE handles missing choices", () => {
    const events = normalizeOpenAISSE(
      `data: ${JSON.stringify({ object: "chat.completion.chunk" })}`,
    );
    expect(events).toBeNull();
  });

  it("normalizeGeminiStream handles empty candidates", () => {
    const events = normalizeGeminiStream(JSON.stringify({ candidates: [] }));
    // No candidates means no events
    expect(events).toBeNull();
  });

  it("normalizeClaudeOutput handles unknown type gracefully", () => {
    const events = normalizeClaudeOutput(
      JSON.stringify({ type: "unknown_type" }),
    );
    expect(events).toBeNull();
  });
});

// ─── All events have protocolVersion ─────────────────────────────────

describe("protocol version consistency", () => {
  it("all Claude events include protocolVersion", () => {
    const inputs = [
      {
        type: "assistant",
        message: { role: "assistant", content: [{ type: "text", text: "hi" }] },
        session_id: "s",
      },
      {
        type: "user",
        message: {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: "t1", content: "ok" }],
        },
        session_id: "s",
      },
      {
        type: "result",
        subtype: "success",
        total_cost_usd: 0.01,
        duration_ms: 100,
        duration_api_ms: 80,
        is_error: false,
        num_turns: 1,
        result: "ok",
        session_id: "s",
      },
      { type: "custom-stop", session_id: null, duration_ms: 100 },
      {
        type: "custom-error",
        session_id: null,
        duration_ms: 100,
        error_info: "err",
      },
      {
        type: "system",
        subtype: "init",
        session_id: "s",
        tools: [],
        mcp_servers: [],
      },
    ];

    for (const input of inputs) {
      const events = normalizeClaudeOutput(JSON.stringify(input));
      if (events) {
        for (const event of events) {
          expect(event.protocolVersion).toBe(AGENT_PROTOCOL_VERSION);
        }
      }
    }
  });
});
