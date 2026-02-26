/**
 * Output parser for Claude Code JSONL structured output.
 *
 * Extracts structured results from agent runs: files changed, commands run,
 * tool calls, token usage, and cost data.
 */

export interface ToolCall {
  name: string;
  input?: Record<string, unknown>;
}

export interface CostData {
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  model: string;
}

export interface ParsedOutput {
  /** Files that were written or edited */
  filesChanged: string[];
  /** Shell commands that were executed */
  commandsRun: string[];
  /** All tool calls made during the session */
  toolCalls: ToolCall[];
  /** Token usage and cost (from result message) */
  cost: CostData | null;
  /** Final result text (from type=result message) */
  resultText: string | null;
  /** Whether the session completed successfully */
  success: boolean;
  /** Number of JSONL lines that failed to parse */
  parseErrors: number;
}

/**
 * Parse a complete JSONL output string from a Claude Code agent run.
 * Handles partial/malformed lines gracefully — they are counted as parseErrors.
 */
export function parseAgentOutput(jsonlOutput: string): ParsedOutput {
  const result: ParsedOutput = {
    filesChanged: [],
    commandsRun: [],
    toolCalls: [],
    cost: null,
    resultText: null,
    success: false,
    parseErrors: 0,
  };

  const seenFiles = new Set<string>();
  const seenCommands = new Set<string>();
  const lines = jsonlOutput.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      result.parseErrors++;
      continue;
    }

    const msgType = obj["type"] as string | undefined;

    // Tool use — extract file paths and commands
    if (msgType === "tool_use") {
      const toolName = (obj["name"] ?? obj["tool_name"]) as string | undefined;
      const toolInput = (obj["input"] ?? obj["tool_input"]) as
        | Record<string, unknown>
        | undefined;

      if (toolName) {
        result.toolCalls.push({ name: toolName, input: toolInput });
      }

      const filePath = extractFilePath(toolName, toolInput);
      if (filePath && !seenFiles.has(filePath)) {
        seenFiles.add(filePath);
        result.filesChanged.push(filePath);
      }

      const command = extractCommand(toolName, toolInput);
      if (command && !seenCommands.has(command)) {
        seenCommands.add(command);
        result.commandsRun.push(command);
      }
    }

    // Result message — contains cost data and final text
    if (msgType === "result") {
      result.success = true;

      // Extract result text
      const resultText =
        typeof obj["result"] === "string"
          ? obj["result"]
          : typeof obj["content"] === "string"
            ? obj["content"]
            : null;
      if (resultText) {
        result.resultText = resultText;
      }

      // Extract cost data from various possible locations
      result.cost = extractCostData(obj);
    }
  }

  return result;
}

/**
 * Extract cost data from a result-type JSONL object.
 * Claude Code may place cost info in different fields depending on version.
 */
function extractCostData(obj: Record<string, unknown>): CostData | null {
  // Direct top-level fields
  const costUsd = extractNumber(obj["costUsd"] ?? obj["cost_usd"] ?? obj["total_cost"]);
  const inputTokens = extractNumber(obj["inputTokens"] ?? obj["input_tokens"]);
  const outputTokens = extractNumber(obj["outputTokens"] ?? obj["output_tokens"]);
  const model = (obj["model"] as string) ?? "unknown";

  if (costUsd !== null && inputTokens !== null && outputTokens !== null) {
    return { inputTokens, outputTokens, costUsd, model };
  }

  // Nested under "usage" or "stats"
  const usage = (obj["usage"] ?? obj["stats"]) as Record<string, unknown> | undefined;
  if (usage) {
    const uInputTokens = extractNumber(usage["inputTokens"] ?? usage["input_tokens"]);
    const uOutputTokens = extractNumber(usage["outputTokens"] ?? usage["output_tokens"]);
    const uCostUsd = extractNumber(usage["costUsd"] ?? usage["cost_usd"] ?? usage["total_cost"]);
    const uModel = (usage["model"] as string) ?? model;

    if (uInputTokens !== null && uOutputTokens !== null) {
      return {
        inputTokens: uInputTokens,
        outputTokens: uOutputTokens,
        costUsd: uCostUsd ?? 0,
        model: uModel,
      };
    }
  }

  return null;
}

function extractNumber(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

function extractFilePath(
  toolName: string | undefined,
  input: Record<string, unknown> | undefined,
): string | null {
  if (!input || !toolName) return null;
  const writeTools = ["Write", "Edit", "Read", "file_editor", "write_file", "read_file"];
  if (writeTools.includes(toolName)) {
    return ((input["file_path"] ?? input["path"] ?? input["filePath"]) as string) ?? null;
  }
  return null;
}

function extractCommand(
  toolName: string | undefined,
  input: Record<string, unknown> | undefined,
): string | null {
  if (!input || !toolName) return null;
  const bashTools = ["Bash", "bash", "execute"];
  if (bashTools.includes(toolName)) {
    return ((input["command"] ?? input["cmd"]) as string) ?? null;
  }
  return null;
}
