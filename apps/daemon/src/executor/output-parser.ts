/**
 * Output parser for Claude Code JSONL structured output.
 *
 * Handles both stream-json format (--output-format stream-json) and
 * legacy json format (--output-format json) for backward compatibility.
 *
 * stream-json event types:
 *   system           — init event with session metadata
 *   stream_event     — Anthropic API streaming: content_block_start (tool_use),
 *                      content_block_delta (text), message_delta, etc.
 *   assistant        — consolidated message with content blocks
 *   rate_limit_event — skipped
 *   result           — final summary with cost, usage, duration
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
 * Handles both stream-json and legacy json formats.
 * Partial/malformed lines are counted as parseErrors.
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

    // ── stream-json: stream_event with content_block_start (tool_use) ──
    if (msgType === "stream_event") {
      const evt = obj["event"] as Record<string, unknown> | undefined;
      if (!evt) continue;

      const evtType = evt["type"] as string;

      if (evtType === "content_block_start") {
        const block = evt["content_block"] as Record<string, unknown> | undefined;
        if (block?.["type"] === "tool_use") {
          const toolName = block["name"] as string | undefined;
          if (toolName) {
            // Tool input isn't available at content_block_start — it streams via deltas.
            // Record the tool call name; input will be extracted from consolidated assistant.
            result.toolCalls.push({ name: toolName });
          }
        }
      }
      continue;
    }

    // ── stream-json: assistant (consolidated message with content blocks) ──
    if (msgType === "assistant") {
      const msg = obj["message"] as Record<string, unknown> | undefined;
      const contentBlocks = msg?.["content"] as Array<Record<string, unknown>> | undefined;
      if (contentBlocks) {
        for (const block of contentBlocks) {
          if (block["type"] === "tool_use") {
            const toolName = block["name"] as string | undefined;
            const toolInput = block["input"] as Record<string, unknown> | undefined;

            if (toolName) {
              // The consolidated assistant message has the full tool input.
              // Update the last matching tool call with the input, or add a new one.
              const existing = findLastToolCall(result.toolCalls, toolName);
              if (existing && !existing.input) {
                existing.input = toolInput;
              } else {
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
          }
        }
      }
      continue;
    }

    // ── Legacy: top-level tool_use ──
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
      continue;
    }

    // ── Result message — contains cost data and final text ──
    if (msgType === "result") {
      result.success = !(obj["is_error"] as boolean | undefined);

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

      // Extract cost data
      result.cost = extractCostData(obj);
    }

    // Skip: system, rate_limit_event, text (legacy), etc.
  }

  return result;
}

/**
 * Find the last tool call with a given name that doesn't have input yet.
 */
function findLastToolCall(toolCalls: ToolCall[], name: string): ToolCall | undefined {
  for (let i = toolCalls.length - 1; i >= 0; i--) {
    if (toolCalls[i]!.name === name && !toolCalls[i]!.input) {
      return toolCalls[i];
    }
  }
  return undefined;
}

/**
 * Extract cost data from a result-type JSONL object.
 * Handles stream-json format (total_cost_usd, usage, modelUsage) and
 * legacy format (costUsd, cost_usd, nested usage).
 */
function extractCostData(obj: Record<string, unknown>): CostData | null {
  // stream-json: result has total_cost_usd, usage { input_tokens, output_tokens, ... }, modelUsage { [model]: { ... } }
  const totalCostUsd = extractNumber(obj["total_cost_usd"]);

  const usage = obj["usage"] as Record<string, unknown> | undefined;
  const modelUsage = obj["modelUsage"] as Record<string, unknown> | undefined;

  // Determine model name
  let model = "unknown";
  if (modelUsage) {
    const models = Object.keys(modelUsage);
    if (models[0]) model = models[0];
  } else if (typeof obj["model"] === "string") {
    model = obj["model"];
  } else if (usage && typeof usage["model"] === "string") {
    model = usage["model"];
  }

  // Try modelUsage first (most accurate for multi-model runs)
  if (modelUsage) {
    let totalIn = 0;
    let totalOut = 0;
    let totalCost = 0;
    for (const data of Object.values(modelUsage)) {
      const d = data as Record<string, unknown>;
      totalIn += extractNumber(d["inputTokens"]) ?? 0;
      totalOut += extractNumber(d["outputTokens"]) ?? 0;
      totalCost += extractNumber(d["costUSD"]) ?? 0;
    }
    if (totalIn > 0 || totalOut > 0) {
      return {
        inputTokens: totalIn,
        outputTokens: totalOut,
        costUsd: totalCost > 0 ? totalCost : totalCostUsd ?? 0,
        model,
      };
    }
  }

  // Try usage object (stream-json standard)
  if (usage) {
    const inputTokens = extractNumber(usage["input_tokens"] ?? usage["inputTokens"]);
    const outputTokens = extractNumber(usage["output_tokens"] ?? usage["outputTokens"]);
    if (inputTokens !== null && outputTokens !== null) {
      return {
        inputTokens,
        outputTokens,
        costUsd: totalCostUsd ?? extractNumber(usage["costUsd"] ?? usage["cost_usd"]) ?? 0,
        model,
      };
    }
  }

  // Legacy: direct top-level fields
  const costUsd = extractNumber(obj["costUsd"] ?? obj["cost_usd"] ?? obj["total_cost"]);
  const inputTokens = extractNumber(obj["inputTokens"] ?? obj["input_tokens"]);
  const outputTokens = extractNumber(obj["outputTokens"] ?? obj["output_tokens"]);

  if (inputTokens !== null && outputTokens !== null) {
    return { inputTokens, outputTokens, costUsd: costUsd ?? 0, model };
  }

  // Legacy: nested under "stats"
  const stats = obj["stats"] as Record<string, unknown> | undefined;
  if (stats) {
    const sInputTokens = extractNumber(stats["inputTokens"] ?? stats["input_tokens"]);
    const sOutputTokens = extractNumber(stats["outputTokens"] ?? stats["output_tokens"]);
    if (sInputTokens !== null && sOutputTokens !== null) {
      return {
        inputTokens: sInputTokens,
        outputTokens: sOutputTokens,
        costUsd: extractNumber(stats["costUsd"] ?? stats["cost_usd"] ?? stats["total_cost"]) ?? costUsd ?? 0,
        model: (stats["model"] as string) ?? model,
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
