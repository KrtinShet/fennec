import { describe, it, expect } from "vitest";
import { parseLine, parseChunk } from "../parser.js";

describe("OpenCode parser", () => {
  describe("parseLine", () => {
    it("returns null for empty lines", () => {
      expect(parseLine("")).toBeNull();
      expect(parseLine("   ")).toBeNull();
    });

    it("parses step_start as system with session info", () => {
      const line = JSON.stringify({
        type: "step_start",
        step_id: "step-001",
        model: "claude-sonnet-4-20250514",
        tools: ["bash", "write", "read"],
        version: "0.2.0",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("system");
      expect(result!.content).toContain("step_start");
      expect(result!.content).toContain("step-001");
      expect(result!.content).toContain("claude-sonnet-4-20250514");
      expect(result!.session).toBeDefined();
      expect(result!.session!.sessionId).toBe("step-001");
      expect(result!.session!.model).toBe("claude-sonnet-4-20250514");
      expect(result!.session!.tools).toEqual(["bash", "write", "read"]);
    });

    it("parses message.part.updated with text as text_delta", () => {
      const line = JSON.stringify({
        type: "message.part.updated",
        part: {
          type: "text",
          content: "Let me analyze the codebase.",
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("text_delta");
      expect(result!.content).toBe("Let me analyze the codebase.");
    });

    it("parses message.part.updated with tool as tool_use", () => {
      const line = JSON.stringify({
        type: "message.part.updated",
        part: {
          type: "tool",
          name: "bash",
          id: "tool-123",
          input: { command: "ls -la" },
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("bash");
      expect(result!.toolCallId).toBe("tool-123");
      expect(result!.command).toBe("ls -la");
    });

    it("parses message.part.updated with file write tool", () => {
      const line = JSON.stringify({
        type: "message.part.updated",
        part: {
          type: "tool",
          name: "write",
          id: "tool-456",
          input: { file_path: "/src/main.ts", content: "export {}" },
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("write");
      expect(result!.filePath).toBe("/src/main.ts");
    });

    it("skips thinking parts", () => {
      const line = JSON.stringify({
        type: "message.part.updated",
        part: {
          type: "thinking",
          content: "I need to think about this...",
        },
      });

      expect(parseLine(line)).toBeNull();
    });

    it("returns null for message.part.updated without part", () => {
      const line = JSON.stringify({
        type: "message.part.updated",
      });

      expect(parseLine(line)).toBeNull();
    });

    it("parses step_finish as result with cost info", () => {
      const line = JSON.stringify({
        type: "step_finish",
        model: "claude-sonnet-4-20250514",
        result: "Successfully implemented the feature",
        usage: {
          input_tokens: 3000,
          output_tokens: 1500,
        },
        total_cost_usd: 0.05,
        duration_ms: 15000,
        num_turns: 4,
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("result");
      expect(result!.content).toBe("Successfully implemented the feature");
      expect(result!.cost).toBeDefined();
      expect(result!.cost!.inputTokens).toBe(3000);
      expect(result!.cost!.outputTokens).toBe(1500);
      expect(result!.cost!.costUsd).toBe(0.05);
      expect(result!.cost!.durationMs).toBe(15000);
      expect(result!.cost!.model).toBe("claude-sonnet-4-20250514");
      expect(result!.cost!.numTurns).toBe(4);
    });

    it("parses step_finish with error", () => {
      const line = JSON.stringify({
        type: "step_finish",
        model: "gpt-4o",
        is_error: true,
        result: "Build failed with exit code 1",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("result");
      expect(result!.content).toContain("error");
      expect(result!.content).toContain("Build failed with exit code 1");
    });

    it("parses non-JSON lines as assistant text", () => {
      const result = parseLine("Plaintext output from opencode");
      expect(result).not.toBeNull();
      expect(result!.type).toBe("assistant");
      expect(result!.content).toBe("Plaintext output from opencode");
    });

    it("detects PR URLs in text content", () => {
      const line = JSON.stringify({
        type: "message.part.updated",
        part: {
          type: "text",
          content: "Created https://github.com/org/repo/pull/7 successfully",
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.prUrl).toBe("https://github.com/org/repo/pull/7");
    });

    it("returns unknown for unrecognized event types", () => {
      const line = JSON.stringify({
        type: "custom.event",
        data: "something",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("unknown");
    });
  });

  describe("parseChunk", () => {
    it("parses multiple lines and returns remainder", () => {
      const line1 = JSON.stringify({ type: "step_start", step_id: "s1", model: "gpt-4o" });
      const line2 = JSON.stringify({ type: "message.part.updated", part: { type: "text", content: "Hello" } });
      const partial = '{"type":"step_fi';

      const { messages, remainder } = parseChunk(line1 + "\n" + line2 + "\n" + partial);

      expect(messages.length).toBe(2);
      expect(messages[0]!.type).toBe("system");
      expect(messages[1]!.type).toBe("text_delta");
      expect(remainder).toBe(partial);
    });

    it("returns empty messages for buffer without complete lines", () => {
      const { messages, remainder } = parseChunk('{"type":"step_start');
      expect(messages.length).toBe(0);
      expect(remainder).toBe('{"type":"step_start');
    });

    it("handles empty buffer", () => {
      const { messages, remainder } = parseChunk("");
      expect(messages.length).toBe(0);
      expect(remainder).toBe("");
    });
  });
});
