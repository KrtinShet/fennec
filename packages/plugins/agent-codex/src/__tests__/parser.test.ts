import { describe, it, expect } from "vitest";
import { parseLine, parseChunk } from "../parser.js";

describe("Codex parser", () => {
  describe("parseLine", () => {
    it("returns null for empty lines", () => {
      expect(parseLine("")).toBeNull();
      expect(parseLine("   ")).toBeNull();
    });

    it("parses thread.started as system with session info", () => {
      const line = JSON.stringify({
        type: "thread.started",
        thread_id: "thread-abc-123",
        model: "o3",
        version: "0.1.0",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("system");
      expect(result!.content).toContain("thread.started");
      expect(result!.content).toContain("o3");
      expect(result!.session).toBeDefined();
      expect(result!.session!.sessionId).toBe("thread-abc-123");
      expect(result!.session!.model).toBe("o3");
    });

    it("parses item.completed with agent_message as assistant", () => {
      const line = JSON.stringify({
        type: "item.completed",
        item: {
          type: "agent_message",
          content: [{ type: "text", text: "I will create a new file for you." }],
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("assistant");
      expect(result!.content).toBe("I will create a new file for you.");
    });

    it("parses item.completed with command_execution as tool_use", () => {
      const line = JSON.stringify({
        type: "item.completed",
        item: {
          type: "command_execution",
          id: "cmd-1",
          command: "ls -la",
          exit_code: 0,
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("command_execution");
      expect(result!.command).toBe("ls -la");
      expect(result!.toolCallId).toBe("cmd-1");
      expect(result!.toolInput).toEqual({ command: "ls -la", exit_code: 0 });
    });

    it("parses item.completed with file_change as tool_use", () => {
      const line = JSON.stringify({
        type: "item.completed",
        item: {
          type: "file_change",
          id: "fc-1",
          file_path: "/src/index.ts",
          change_type: "create",
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("file_change");
      expect(result!.filePath).toBe("/src/index.ts");
      expect(result!.content).toContain("create");
      expect(result!.content).toContain("/src/index.ts");
    });

    it("parses item.started with command_execution as tool_use", () => {
      const line = JSON.stringify({
        type: "item.started",
        item: {
          type: "command_execution",
          id: "cmd-2",
          command: "npm test",
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("tool_use");
      expect(result!.toolName).toBe("command_execution");
      expect(result!.command).toBe("npm test");
      expect(result!.content).toContain("Starting command");
    });

    it("parses turn.completed as result with cost info", () => {
      const line = JSON.stringify({
        type: "turn.completed",
        model: "o3",
        usage: {
          input_tokens: 1500,
          output_tokens: 800,
        },
        total_cost_usd: 0.035,
        duration_ms: 12000,
        num_turns: 3,
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("result");
      expect(result!.content).toBe("turn completed");
      expect(result!.cost).toBeDefined();
      expect(result!.cost!.inputTokens).toBe(1500);
      expect(result!.cost!.outputTokens).toBe(800);
      expect(result!.cost!.costUsd).toBe(0.035);
      expect(result!.cost!.durationMs).toBe(12000);
      expect(result!.cost!.model).toBe("o3");
      expect(result!.cost!.numTurns).toBe(3);
    });

    it("parses error events as system", () => {
      const line = JSON.stringify({
        type: "error",
        message: "Rate limit exceeded",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("system");
      expect(result!.content).toContain("error");
      expect(result!.content).toContain("Rate limit exceeded");
    });

    it("skips item.updated events", () => {
      const line = JSON.stringify({
        type: "item.updated",
        item: {
          type: "agent_message",
          content: [{ type: "text", text: "partial" }],
        },
      });

      expect(parseLine(line)).toBeNull();
    });

    it("parses non-JSON lines as assistant text", () => {
      const result = parseLine("Some plain text output");
      expect(result).not.toBeNull();
      expect(result!.type).toBe("assistant");
      expect(result!.content).toBe("Some plain text output");
    });

    it("detects PR URLs in content", () => {
      const line = JSON.stringify({
        type: "item.completed",
        item: {
          type: "agent_message",
          content: "Created PR https://github.com/org/repo/pull/42",
        },
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.prUrl).toBe("https://github.com/org/repo/pull/42");
    });

    it("returns unknown for unrecognized event types", () => {
      const line = JSON.stringify({
        type: "some.new.event",
        data: "unknown",
      });

      const result = parseLine(line);
      expect(result).not.toBeNull();
      expect(result!.type).toBe("unknown");
    });
  });

  describe("parseChunk", () => {
    it("parses multiple lines and returns remainder", () => {
      const line1 = JSON.stringify({ type: "thread.started", thread_id: "t1", model: "o3" });
      const line2 = JSON.stringify({ type: "item.completed", item: { type: "agent_message", content: "Hello" } });
      const partial = '{"type":"item.comp';

      const { messages, remainder } = parseChunk(line1 + "\n" + line2 + "\n" + partial);

      expect(messages.length).toBe(2);
      expect(messages[0]!.type).toBe("system");
      expect(messages[1]!.type).toBe("assistant");
      expect(remainder).toBe(partial);
    });

    it("returns empty messages for buffer without complete lines", () => {
      const { messages, remainder } = parseChunk('{"type":"thread');
      expect(messages.length).toBe(0);
      expect(remainder).toBe('{"type":"thread');
    });

    it("handles empty buffer", () => {
      const { messages, remainder } = parseChunk("");
      expect(messages.length).toBe(0);
      expect(remainder).toBe("");
    });
  });
});
