import { describe, it, expect } from "vitest";
import { parseLine, parseChunk } from "../parser.js";

describe("Gemini parser", () => {
  describe("parseLine", () => {
    it("returns null for empty lines", () => {
      expect(parseLine("")).toBeNull();
      expect(parseLine("   ")).toBeNull();
    });

    it("parses init event as system with session info", () => {
      const line = JSON.stringify({
        type: "init",
        model: "gemini-2.5-pro",
        session_id: "sess-abc",
        tools: ["shell", "write_file", "read_file"],
        approval_mode: "yolo",
        version: "0.5.0",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("system");
      expect(result!.content).toContain("init");
      expect(result!.content).toContain("gemini-2.5-pro");
      expect(result!.content).toContain("3");
      expect(result!.session).toBeDefined();
      expect(result!.session!.sessionId).toBe("sess-abc");
      expect(result!.session!.model).toBe("gemini-2.5-pro");
      expect(result!.session!.tools).toEqual(["shell", "write_file", "read_file"]);
      expect(result!.session!.permissionMode).toBe("yolo");
    });

    it("parses message event as assistant", () => {
      const line = JSON.stringify({
        type: "message",
        content: "I will help you build this feature.",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("assistant");
      expect(result!.content).toBe("I will help you build this feature.");
    });

    it("parses partial message as text_delta", () => {
      const line = JSON.stringify({
        type: "message",
        content: "Partial content",
        partial: true,
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("text_delta");
      expect(result!.content).toBe("Partial content");
    });

    it("parses tool_use event", () => {
      const line = JSON.stringify({
        type: "tool_use",
        name: "write_file",
        id: "tool-1",
        input: { file_path: "/src/app.ts", content: "console.log('hello')" },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("write_file");
      expect(result!.toolCallId).toBe("tool-1");
      expect(result!.filePath).toBe("/src/app.ts");
      expect(result!.toolInput).toEqual({ file_path: "/src/app.ts", content: "console.log('hello')" });
    });

    it("parses tool_use with shell command extraction", () => {
      const line = JSON.stringify({
        type: "tool_use",
        name: "shell",
        id: "tool-2",
        input: { command: "npm test" },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("shell");
      expect(result!.command).toBe("npm test");
    });

    it("parses tool_result event", () => {
      const line = JSON.stringify({
        type: "tool_result",
        content: "File written successfully",
        tool_call_id: "tool-1",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_result");
      expect(result!.content).toBe("File written successfully");
      expect(result!.toolCallId).toBe("tool-1");
    });

    it("parses result event with cost info", () => {
      const line = JSON.stringify({
        type: "result",
        result: "Task completed successfully",
        model: "gemini-2.5-pro",
        usage: {
          input_tokens: 2000,
          output_tokens: 1200,
        },
        total_cost_usd: 0.01,
        duration_ms: 8000,
        num_turns: 2,
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("result");
      expect(result!.content).toBe("Task completed successfully");
      expect(result!.cost).toBeDefined();
      expect(result!.cost!.inputTokens).toBe(2000);
      expect(result!.cost!.outputTokens).toBe(1200);
      expect(result!.cost!.costUsd).toBe(0.01);
      expect(result!.cost!.durationMs).toBe(8000);
      expect(result!.cost!.model).toBe("gemini-2.5-pro");
    });

    it("parses result event with is_error flag", () => {
      const line = JSON.stringify({
        type: "result",
        result: "API key invalid",
        is_error: true,
        model: "gemini-2.5-pro",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("result");
      expect(result!.content).toContain("error");
      expect(result!.content).toContain("API key invalid");
    });

    it("skips rate_limit_event", () => {
      const line = JSON.stringify({
        type: "rate_limit_event",
        data: "throttled",
      });

      expect(parseLine(line)).toBeNull();
    });

    it("parses non-JSON lines as assistant text", () => {
      const result = parseLine("Plain text output from gemini");
      expect(result).not.toBeNull();
      expect(result!.type).toBe("assistant");
      expect(result!.content).toBe("Plain text output from gemini");
    });

    it("detects PR URLs in message content", () => {
      const line = JSON.stringify({
        type: "message",
        content: "Created https://github.com/org/repo/pull/99 for you",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.prUrl).toBe("https://github.com/org/repo/pull/99");
    });

    it("returns unknown for unrecognized types", () => {
      const line = JSON.stringify({
        type: "custom_event",
        data: "something",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("unknown");
    });
  });

  describe("parseChunk", () => {
    it("parses multiple lines and returns remainder", () => {
      const line1 = JSON.stringify({ type: "init", model: "gemini-2.5-pro", session_id: "s1", tools: [] });
      const line2 = JSON.stringify({ type: "message", content: "Hello" });
      const partial = '{"type":"tool_u';

      const { messages, remainder } = parseChunk(line1 + "\n" + line2 + "\n" + partial);

      expect(messages.length).toBe(2);
      expect(messages[0]!.type).toBe("system");
      expect(messages[1]!.type).toBe("assistant");
      expect(remainder).toBe(partial);
    });

    it("returns empty messages for buffer without complete lines", () => {
      const { messages, remainder } = parseChunk('{"type":"init');
      expect(messages.length).toBe(0);
      expect(remainder).toBe('{"type":"init');
    });

    it("handles empty buffer", () => {
      const { messages, remainder } = parseChunk("");
      expect(messages.length).toBe(0);
      expect(remainder).toBe("");
    });
  });
});
