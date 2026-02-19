import { describe, it, expect, beforeEach } from "vitest";
import type {
  ToolDefinition,
  ProtocolToolUse,
  ProtocolToolResult,
} from "@fennec/types";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";
import {
  ToolRouter,
  toClaudeToolUse,
  fromClaudeToolUse,
  toOpenAIToolCall,
  fromOpenAIToolCall,
  toGeminiFunctionCall,
  fromGeminiFunctionCall,
} from "../protocol/tool-router.js";

// ─── Fixtures ─────────────────────────────────────────────────

const readFileTool: ToolDefinition = {
  name: "read_file",
  description: "Read a file from disk",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string" },
      encoding: { type: "string" },
    },
    required: ["path"],
  },
};

const writeFileTool: ToolDefinition = {
  name: "write_file",
  description: "Write content to a file",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string" },
      content: { type: "string" },
    },
    required: ["path", "content"],
  },
};

function makeToolUse(
  name: string,
  args: Record<string, unknown>,
): ProtocolToolUse {
  return {
    type: "tool_use",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    id: `tu-${Date.now()}`,
    name,
    arguments: args,
  };
}

function makeToolResult(
  toolUseId: string,
  content: string,
  isError = false,
): ProtocolToolResult {
  return {
    type: "tool_result",
    protocolVersion: AGENT_PROTOCOL_VERSION,
    toolUseId,
    content,
    isError,
  };
}

// ─── Tests ─────────────────────────────────────────────────────

describe("ToolRouter", () => {
  let router: ToolRouter;

  beforeEach(() => {
    router = new ToolRouter();
    router.registerAll([readFileTool, writeFileTool]);
  });

  // ── Registration ──────────────────────────────────────────

  it("registers and lists tool definitions", () => {
    const tools = router.getToolDefinitions();
    expect(tools).toHaveLength(2);
    expect(tools.map((t) => t.name)).toContain("read_file");
    expect(tools.map((t) => t.name)).toContain("write_file");
  });

  it("checks tool existence with has()", () => {
    expect(router.has("read_file")).toBe(true);
    expect(router.has("nonexistent")).toBe(false);
  });

  it("unregisters tools", () => {
    router.unregister("read_file");
    expect(router.has("read_file")).toBe(false);
    expect(router.getToolDefinitions()).toHaveLength(1);
  });

  // ── Validation ────────────────────────────────────────────

  it("validates a valid tool call", () => {
    const result = router.validateToolCall(
      makeToolUse("read_file", { path: "/tmp/file.txt" }),
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toBeUndefined();
  });

  it("rejects tool call for unknown tool", () => {
    const result = router.validateToolCall(
      makeToolUse("delete_file", { path: "/tmp" }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Unknown tool: 'delete_file'");
  });

  it("rejects tool call with missing required argument", () => {
    const result = router.validateToolCall(
      makeToolUse("write_file", { path: "/tmp/file.txt" }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing required argument: 'content'");
  });

  it("rejects tool call with wrong argument type", () => {
    const result = router.validateToolCall(
      makeToolUse("read_file", { path: 123 }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]).toContain("expected type 'string'");
  });

  it("validates a valid tool result", () => {
    const result = router.validateToolResult(
      makeToolResult("tu-123", "file contents", false),
    );
    expect(result.valid).toBe(true);
  });

  it("rejects tool result with missing toolUseId", () => {
    const result = router.validateToolResult({
      type: "tool_result",
      protocolVersion: AGENT_PROTOCOL_VERSION,
      toolUseId: "",
      content: "result",
      isError: false,
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing toolUseId");
  });

  // ── Logging ───────────────────────────────────────────────

  it("logs tool calls and tracks frequency", () => {
    router.logToolCall("read_file", { path: "/a" }, 50, true);
    router.logToolCall("read_file", { path: "/b" }, 30, true);
    router.logToolCall("write_file", { path: "/c", content: "x" }, 100, false);

    expect(router.getLogs()).toHaveLength(3);
    const freq = router.getToolCallFrequency();
    expect(freq.get("read_file")).toBe(2);
    expect(freq.get("write_file")).toBe(1);
  });

  it("clears logs", () => {
    router.logToolCall("read_file", {}, 10, true);
    router.clearLogs();
    expect(router.getLogs()).toHaveLength(0);
  });
});

// ─── Format Translation ────────────────────────────────────────

describe("Tool format translation", () => {
  const toolUse = makeToolUse("read_file", { path: "/tmp/test.txt" });

  it("roundtrips through Claude format", () => {
    const claude = toClaudeToolUse(toolUse);
    expect(claude.type).toBe("tool_use");
    expect(claude.input).toEqual({ path: "/tmp/test.txt" });

    const back = fromClaudeToolUse(claude);
    expect(back.name).toBe("read_file");
    expect(back.arguments).toEqual({ path: "/tmp/test.txt" });
    expect(back.id).toBe(toolUse.id);
  });

  it("roundtrips through OpenAI format", () => {
    const openai = toOpenAIToolCall(toolUse);
    expect(openai.type).toBe("function");
    expect(openai.function.name).toBe("read_file");
    expect(JSON.parse(openai.function.arguments)).toEqual({
      path: "/tmp/test.txt",
    });

    const back = fromOpenAIToolCall(openai);
    expect(back.name).toBe("read_file");
    expect(back.arguments).toEqual({ path: "/tmp/test.txt" });
  });

  it("handles invalid JSON in OpenAI arguments gracefully", () => {
    const result = fromOpenAIToolCall({
      id: "tc-1",
      function: { name: "test", arguments: "not-json" },
    });
    expect(result.arguments).toEqual({ raw: "not-json" });
  });

  it("roundtrips through Gemini format", () => {
    const gemini = toGeminiFunctionCall(toolUse);
    expect(gemini.functionCall.name).toBe("read_file");
    expect(gemini.functionCall.args).toEqual({ path: "/tmp/test.txt" });

    const back = fromGeminiFunctionCall(gemini.functionCall);
    expect(back.name).toBe("read_file");
    expect(back.arguments).toEqual({ path: "/tmp/test.txt" });
  });
});
