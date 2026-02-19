import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  OpenAIAgentsAdapter,
  parseOpenAIAgentsSSE,
  createOpenAIAgentsFactory,
} from "../adapters/openai-protocol.js";

// ─── SSE Parsing Tests ──────────────────────────────────────────────

describe("parseOpenAIAgentsSSE", () => {
  it("parses text delta events", () => {
    const line = JSON.stringify({
      type: "response.output_text.delta",
      delta: "Hello world",
    });
    const events = parseOpenAIAgentsSSE(`data: ${line}`);
    expect(events).toHaveLength(1);
    expect(events![0]).toMatchObject({
      type: "text_delta",
      content: "Hello world",
    });
  });

  it("parses content_part.delta events", () => {
    const line = JSON.stringify({
      type: "response.content_part.delta",
      delta: "partial text",
    });
    const events = parseOpenAIAgentsSSE(line);
    expect(events).toHaveLength(1);
    expect(events![0]).toMatchObject({
      type: "text_delta",
      content: "partial text",
    });
  });

  it("parses function call output items", () => {
    const line = JSON.stringify({
      type: "response.output_item.added",
      item: {
        type: "function_call",
        call_id: "call-123",
        name: "read_file",
        arguments: '{"path": "/tmp/test.txt"}',
      },
    });
    const events = parseOpenAIAgentsSSE(line);
    expect(events).toHaveLength(1);
    expect(events![0]).toMatchObject({
      type: "tool_use",
      id: "call-123",
      name: "read_file",
      arguments: { path: "/tmp/test.txt" },
    });
  });

  it("parses response.completed with usage", () => {
    const line = JSON.stringify({
      type: "response.completed",
      response: {
        model: "gpt-4o",
        usage: {
          input_tokens: 100,
          output_tokens: 50,
        },
      },
    });
    const events = parseOpenAIAgentsSSE(line);
    expect(events).toHaveLength(1);
    expect(events![0]).toMatchObject({
      type: "cost_report",
      inputTokens: 100,
      outputTokens: 50,
      model: "gpt-4o",
    });
  });

  it("parses error events", () => {
    const line = JSON.stringify({
      type: "error",
      error: {
        code: "rate_limit",
        message: "Too many requests",
      },
    });
    const events = parseOpenAIAgentsSSE(line);
    expect(events).toHaveLength(1);
    expect(events![0]).toMatchObject({
      type: "error",
      code: "rate_limit",
      message: "Too many requests",
    });
  });

  it("returns null for [DONE] marker", () => {
    expect(parseOpenAIAgentsSSE("data: [DONE]")).toBeNull();
  });

  it("returns null for empty lines", () => {
    expect(parseOpenAIAgentsSSE("")).toBeNull();
    expect(parseOpenAIAgentsSSE("  ")).toBeNull();
  });

  it("returns null for invalid JSON", () => {
    expect(parseOpenAIAgentsSSE("data: not-json")).toBeNull();
  });

  it("returns null for unknown event types", () => {
    const line = JSON.stringify({ type: "response.some_unknown_event" });
    expect(parseOpenAIAgentsSSE(line)).toBeNull();
  });

  it("skips function_call_arguments.delta (accumulated elsewhere)", () => {
    const line = JSON.stringify({
      type: "response.function_call_arguments.delta",
      delta: '{"part',
    });
    expect(parseOpenAIAgentsSSE(line)).toBeNull();
  });
});

// ─── Feature Flag Tests ─────────────────────────────────────────────

describe("createOpenAIAgentsFactory", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("returns null when feature flag is not set", () => {
    delete process.env.FENNEC_OPENAI_AGENTS_ENABLED;
    expect(createOpenAIAgentsFactory()).toBeNull();
  });

  it("returns null when feature flag is false", () => {
    process.env.FENNEC_OPENAI_AGENTS_ENABLED = "false";
    expect(createOpenAIAgentsFactory()).toBeNull();
  });

  it("throws when flag is set but API key is missing", () => {
    process.env.FENNEC_OPENAI_AGENTS_ENABLED = "true";
    delete process.env.OPENAI_API_KEY;
    expect(() => createOpenAIAgentsFactory()).toThrow("OPENAI_API_KEY");
  });

  it("returns a factory when flag and API key are set", () => {
    process.env.FENNEC_OPENAI_AGENTS_ENABLED = "true";
    process.env.OPENAI_API_KEY = "sk-test-key";
    const factory = createOpenAIAgentsFactory();
    expect(factory).toBeInstanceOf(Function);
    const adapter = factory!();
    expect(adapter).toBeInstanceOf(OpenAIAgentsAdapter);
  });
});

// ─── Adapter Tests ──────────────────────────────────────────────────

describe("OpenAIAgentsAdapter", () => {
  it("declares correct capabilities", () => {
    const adapter = new OpenAIAgentsAdapter("sk-test");
    const caps = adapter.getCapabilities();
    expect(caps.streaming).toBe(true);
    expect(caps.toolUse).toBe(true);
    expect(caps.imageInput).toBe(true);
    expect(caps.codeExecution).toBe(false);
    expect(caps.mcpSupport).toBe(false);
    expect(caps.supportedModels).toContain("gpt-4o");
    expect(caps.supportedModels).toContain("o3");
  });

  it("kill aborts active request", async () => {
    const adapter = new OpenAIAgentsAdapter("sk-test");
    // No active request — should not throw
    await adapter.kill("nonexistent");
  });

  describe("integration: mock SSE stream", () => {
    it("produces full protocol event sequence from mocked SSE", () => {
      const sseLines = [
        'data: {"type":"response.output_text.delta","delta":"Hello"}',
        'data: {"type":"response.output_text.delta","delta":" world"}',
        'data: {"type":"response.output_item.added","item":{"type":"function_call","call_id":"c1","name":"bash","arguments":"{\\"cmd\\":\\"ls\\"}"}}',
        'data: {"type":"response.completed","response":{"model":"gpt-4o","usage":{"input_tokens":50,"output_tokens":25}}}',
        "data: [DONE]",
      ];

      const allEvents = sseLines.flatMap(
        (line) => parseOpenAIAgentsSSE(line) ?? [],
      );

      expect(allEvents).toHaveLength(4);
      expect(allEvents[0]!.type).toBe("text_delta");
      expect(allEvents[1]!.type).toBe("text_delta");
      expect(allEvents[2]!.type).toBe("tool_use");
      expect(allEvents[3]!.type).toBe("cost_report");

      // Verify protocol version is set on all events
      for (const event of allEvents) {
        expect(event.protocolVersion).toBe("1.0");
      }
    });
  });
});
