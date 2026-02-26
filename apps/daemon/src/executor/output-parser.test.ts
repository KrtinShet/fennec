import { describe, it, expect } from "vitest";
import { parseAgentOutput } from "./output-parser.js";

describe("parseAgentOutput", () => {
  it("returns empty result for empty input", () => {
    const result = parseAgentOutput("");
    expect(result.filesChanged).toEqual([]);
    expect(result.commandsRun).toEqual([]);
    expect(result.toolCalls).toEqual([]);
    expect(result.cost).toBeNull();
    expect(result.resultText).toBeNull();
    expect(result.success).toBe(false);
    expect(result.parseErrors).toBe(0);
  });

  it("extracts files changed from Write tool calls", () => {
    const jsonl = [
      JSON.stringify({ type: "tool_use", name: "Write", input: { file_path: "/src/app.ts" } }),
      JSON.stringify({ type: "tool_use", name: "Edit", input: { file_path: "/src/utils.ts" } }),
    ].join("\n");

    const result = parseAgentOutput(jsonl);
    expect(result.filesChanged).toEqual(["/src/app.ts", "/src/utils.ts"]);
    expect(result.toolCalls).toHaveLength(2);
  });

  it("deduplicates files changed", () => {
    const jsonl = [
      JSON.stringify({ type: "tool_use", name: "Write", input: { file_path: "/src/app.ts" } }),
      JSON.stringify({ type: "tool_use", name: "Edit", input: { file_path: "/src/app.ts" } }),
    ].join("\n");

    const result = parseAgentOutput(jsonl);
    expect(result.filesChanged).toEqual(["/src/app.ts"]);
  });

  it("extracts commands from Bash tool calls", () => {
    const jsonl = [
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "pnpm build" } }),
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "pnpm test" } }),
    ].join("\n");

    const result = parseAgentOutput(jsonl);
    expect(result.commandsRun).toEqual(["pnpm build", "pnpm test"]);
  });

  it("deduplicates commands", () => {
    const jsonl = [
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "pnpm build" } }),
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "pnpm build" } }),
    ].join("\n");

    const result = parseAgentOutput(jsonl);
    expect(result.commandsRun).toEqual(["pnpm build"]);
  });

  it("extracts cost data from result message (top-level)", () => {
    const jsonl = JSON.stringify({
      type: "result",
      result: "Task completed successfully",
      costUsd: 0.042,
      inputTokens: 1500,
      outputTokens: 500,
      model: "claude-sonnet-4-20250514",
    });

    const result = parseAgentOutput(jsonl);
    expect(result.success).toBe(true);
    expect(result.resultText).toBe("Task completed successfully");
    expect(result.cost).toEqual({
      inputTokens: 1500,
      outputTokens: 500,
      costUsd: 0.042,
      model: "claude-sonnet-4-20250514",
    });
  });

  it("extracts cost data from nested usage object", () => {
    const jsonl = JSON.stringify({
      type: "result",
      result: "Done",
      usage: {
        input_tokens: 2000,
        output_tokens: 800,
        cost_usd: 0.065,
        model: "claude-opus-4-20250514",
      },
    });

    const result = parseAgentOutput(jsonl);
    expect(result.cost).toEqual({
      inputTokens: 2000,
      outputTokens: 800,
      costUsd: 0.065,
      model: "claude-opus-4-20250514",
    });
  });

  it("extracts cost data from stats object", () => {
    const jsonl = JSON.stringify({
      type: "result",
      content: "Finished",
      stats: {
        inputTokens: 3000,
        outputTokens: 1200,
        total_cost: 0.1,
      },
    });

    const result = parseAgentOutput(jsonl);
    expect(result.cost).toEqual({
      inputTokens: 3000,
      outputTokens: 1200,
      costUsd: 0.1,
      model: "unknown",
    });
  });

  it("handles malformed JSON lines gracefully", () => {
    const jsonl = [
      "not valid json {",
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "ls" } }),
      "another bad line",
      JSON.stringify({ type: "result", result: "Done", costUsd: 0.01, inputTokens: 100, outputTokens: 50, model: "test" }),
    ].join("\n");

    const result = parseAgentOutput(jsonl);
    expect(result.parseErrors).toBe(2);
    expect(result.commandsRun).toEqual(["ls"]);
    expect(result.success).toBe(true);
    expect(result.cost).not.toBeNull();
  });

  it("handles empty lines", () => {
    const jsonl = [
      "",
      JSON.stringify({ type: "tool_use", name: "Read", input: { file_path: "/a.ts" } }),
      "",
      "",
    ].join("\n");

    const result = parseAgentOutput(jsonl);
    expect(result.filesChanged).toEqual(["/a.ts"]);
    expect(result.parseErrors).toBe(0);
  });

  it("handles Read tool calls as file changes", () => {
    const jsonl = JSON.stringify({
      type: "tool_use",
      name: "Read",
      input: { file_path: "/src/index.ts" },
    });

    const result = parseAgentOutput(jsonl);
    expect(result.filesChanged).toEqual(["/src/index.ts"]);
  });

  it("ignores tool calls without file paths or commands", () => {
    const jsonl = JSON.stringify({
      type: "tool_use",
      name: "Grep",
      input: { pattern: "TODO" },
    });

    const result = parseAgentOutput(jsonl);
    expect(result.filesChanged).toEqual([]);
    expect(result.commandsRun).toEqual([]);
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0]!.name).toBe("Grep");
  });

  it("handles result with content field instead of result field", () => {
    const jsonl = JSON.stringify({
      type: "result",
      content: "All tests pass",
      inputTokens: 500,
      outputTokens: 200,
      costUsd: 0.01,
      model: "claude-haiku-4-20250514",
    });

    const result = parseAgentOutput(jsonl);
    expect(result.resultText).toBe("All tests pass");
    expect(result.success).toBe(true);
  });

  it("processes a full realistic agent run", () => {
    const lines = [
      JSON.stringify({ type: "assistant", content: "I'll start by reading the file." }),
      JSON.stringify({ type: "tool_use", name: "Read", input: { file_path: "/src/app.ts" } }),
      JSON.stringify({ type: "tool_result", content: "file contents here..." }),
      JSON.stringify({ type: "tool_use", name: "Edit", input: { file_path: "/src/app.ts" } }),
      JSON.stringify({ type: "tool_result", content: "edit applied" }),
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "pnpm build" } }),
      JSON.stringify({ type: "tool_result", content: "build succeeded" }),
      JSON.stringify({ type: "tool_use", name: "Bash", input: { command: "pnpm test" } }),
      JSON.stringify({ type: "tool_result", content: "3 tests passed" }),
      JSON.stringify({
        type: "result",
        result: "Successfully fixed the bug and all tests pass.",
        inputTokens: 15000,
        outputTokens: 3000,
        costUsd: 0.234,
        model: "claude-sonnet-4-20250514",
      }),
    ];

    const result = parseAgentOutput(lines.join("\n"));
    expect(result.success).toBe(true);
    expect(result.filesChanged).toEqual(["/src/app.ts"]);
    expect(result.commandsRun).toEqual(["pnpm build", "pnpm test"]);
    expect(result.toolCalls).toHaveLength(4);
    expect(result.resultText).toBe("Successfully fixed the bug and all tests pass.");
    expect(result.cost).toEqual({
      inputTokens: 15000,
      outputTokens: 3000,
      costUsd: 0.234,
      model: "claude-sonnet-4-20250514",
    });
    expect(result.parseErrors).toBe(0);
  });

  it("handles alternative field names (tool_name, tool_input)", () => {
    const jsonl = JSON.stringify({
      type: "tool_use",
      tool_name: "Write",
      tool_input: { path: "/out/file.ts" },
    });

    const result = parseAgentOutput(jsonl);
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0]!.name).toBe("Write");
    expect(result.filesChanged).toEqual(["/out/file.ts"]);
  });

  it("handles string-typed cost values", () => {
    const jsonl = JSON.stringify({
      type: "result",
      result: "Done",
      costUsd: "0.05",
      inputTokens: "1000",
      outputTokens: "500",
      model: "test",
    });

    const result = parseAgentOutput(jsonl);
    expect(result.cost).toEqual({
      inputTokens: 1000,
      outputTokens: 500,
      costUsd: 0.05,
      model: "test",
    });
  });

  it("returns null cost when no cost data present in result", () => {
    const jsonl = JSON.stringify({
      type: "result",
      result: "Done with no cost info",
    });

    const result = parseAgentOutput(jsonl);
    expect(result.success).toBe(true);
    expect(result.cost).toBeNull();
  });
});
