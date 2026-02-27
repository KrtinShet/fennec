/**
 * NDJSON parser for Claude Code CLI `--output-format stream-json` output.
 *
 * The stream-json format emits these top-level event types:
 *
 *   system           — init event (subtype "init") with session metadata
 *   stream_event     — Anthropic API streaming events: message_start, content_block_start,
 *                      content_block_delta, content_block_stop, message_delta, message_stop
 *   assistant        — consolidated full message (emitted with --include-partial-messages)
 *   rate_limit_event — rate limit status (skipped)
 *   result           — final summary with cost, usage, duration
 *
 * This parser normalizes all of these into a flat ParsedMessage array that
 * downstream consumers (SSE streaming, output aggregation, cost tracking) can use
 * without knowing the raw protocol details.
 */

// --- Public types ---

export type ParsedMessageType =
  | "assistant"
  | "tool_use"
  | "tool_result"
  | "system"
  | "result"
  | "text_delta"
  | "unknown";

export interface ParsedMessage {
  type: ParsedMessageType;
  content: string;
  toolName?: string;
  toolCallId?: string;
  toolInput?: Record<string, unknown>;
  filePath?: string;
  command?: string;
  prUrl?: string;
  /** Cost/usage data (only present on type "result") */
  cost?: CostInfo;
  /** Session metadata (only present on type "system" from init) */
  session?: SessionInfo;
  raw: unknown;
}

export interface CostInfo {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreateTokens: number;
  costUsd: number;
  durationMs: number;
  apiDurationMs: number;
  numTurns: number;
  model: string;
}

export interface SessionInfo {
  sessionId: string;
  model: string;
  tools: string[];
  permissionMode: string;
  version: string;
}

// --- Internals ---

const PR_URL_RE = /https:\/\/github\.com\/[^\s"')\]]+\/pull\/\d+/g;

function detectPrUrl(text: string): string | undefined {
  return text.match(PR_URL_RE)?.[0];
}

// --- Main parser ---

/**
 * Parse a single NDJSON line from Claude Code's `--output-format stream-json` output.
 * Returns null for lines that should be skipped (empty, rate_limit_event).
 */
export function parseLine(line: string): ParsedMessage | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    // Not valid JSON — plain text output, treat as assistant
    return {
      type: "assistant",
      content: trimmed,
      prUrl: detectPrUrl(trimmed),
      raw: trimmed,
    };
  }

  const msgType = obj["type"] as string | undefined;
  const prUrl = detectPrUrl(trimmed);

  switch (msgType) {
    // ── Skip ──
    case "rate_limit_event":
      return null;

    // ── system (init) ──
    case "system":
      return parseSystemEvent(obj, prUrl);

    // ── stream_event (Anthropic API streaming deltas) ──
    case "stream_event":
      return parseStreamEvent(obj, prUrl);

    // ── assistant (consolidated message with --include-partial-messages) ──
    case "assistant":
      return parseAssistantMessage(obj, prUrl);

    // ── result (final summary) ──
    case "result":
      return parseResultMessage(obj, prUrl);

    // ── Legacy --output-format json types (backward compat) ──
    case "text":
      return parseLegacyAssistant(obj, prUrl);
    case "tool_use":
      return parseLegacyToolUse(obj, prUrl);
    case "tool_result":
      return parseLegacyToolResult(obj, prUrl);
    case "error":
    case "status":
      return parseLegacySystem(obj, prUrl);

    default:
      return { type: "unknown", content: JSON.stringify(obj), prUrl, raw: obj };
  }
}

// ── system (init) ─────────────────────────────────────────────────────

function parseSystemEvent(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const subtype = obj["subtype"] as string | undefined;

  if (subtype === "init") {
    const session: SessionInfo = {
      sessionId: (obj["session_id"] as string) ?? "",
      model: (obj["model"] as string) ?? "",
      tools: (obj["tools"] as string[]) ?? [],
      permissionMode: (obj["permissionMode"] as string) ?? "",
      version: (obj["claude_code_version"] as string) ?? "",
    };
    return {
      type: "system",
      content: `init: model=${session.model} tools=${session.tools.length}`,
      session,
      prUrl,
      raw: obj,
    };
  }

  // Other system subtypes
  const content =
    typeof obj["message"] === "string"
      ? obj["message"]
      : typeof obj["content"] === "string"
        ? obj["content"]
        : JSON.stringify(obj);
  return { type: "system", content, prUrl, raw: obj };
}

// ── stream_event ──────────────────────────────────────────────────────

function parseStreamEvent(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage | null {
  const evt = obj["event"] as Record<string, unknown> | undefined;
  if (!evt) return null;

  const evtType = evt["type"] as string;

  switch (evtType) {
    case "content_block_start": {
      const block = evt["content_block"] as Record<string, unknown> | undefined;
      if (block?.["type"] === "tool_use") {
        const toolName = block["name"] as string;
        const toolCallId = block["id"] as string | undefined;
        return {
          type: "tool_use",
          content: `Tool: ${toolName}`,
          toolName,
          toolCallId,
          prUrl,
          raw: obj,
        };
      }
      // text block start — no content yet, skip
      return null;
    }

    case "content_block_delta": {
      const delta = evt["delta"] as Record<string, unknown> | undefined;
      const deltaType = delta?.["type"] as string | undefined;

      if (deltaType === "text_delta") {
        const text = (delta?.["text"] as string) ?? "";
        return {
          type: "text_delta",
          content: text,
          prUrl: detectPrUrl(text),
          raw: obj,
        };
      }

      if (deltaType === "input_json_delta") {
        // Partial tool input JSON — pass through for consumers that want it
        const partial = (delta?.["partial_json"] as string) ?? "";
        return {
          type: "text_delta",
          content: partial,
          raw: obj,
        };
      }

      return null;
    }

    case "message_delta": {
      // Contains stop_reason and output_tokens — informational, skip
      return null;
    }

    // message_start, content_block_stop, message_stop — lifecycle events, skip
    default:
      return null;
  }
}

// ── assistant (consolidated) ──────────────────────────────────────────

function parseAssistantMessage(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage | null {
  const msg = obj["message"] as Record<string, unknown> | undefined;
  const contentBlocks = msg?.["content"] as Array<Record<string, unknown>> | undefined;

  if (!contentBlocks || contentBlocks.length === 0) return null;

  // Flatten content blocks into individual ParsedMessages.
  // For the consolidated assistant event we emit one message that joins all text,
  // plus we extract tool_use blocks. Since parseLine returns a single message,
  // we return the richest representation: if there are tool_use blocks, emit those
  // individually via parseChunk (which calls parseLine per line). For the single-message
  // API, return the assembled text.
  const textParts: string[] = [];
  const toolBlocks: Array<Record<string, unknown>> = [];

  for (const block of contentBlocks) {
    if (block["type"] === "text") {
      textParts.push(block["text"] as string);
    } else if (block["type"] === "tool_use") {
      toolBlocks.push(block);
    }
  }

  const text = textParts.join("");

  // If there are tool blocks, we still return the text message —
  // the tool_use blocks were already emitted via stream_event content_block_start.
  // The consolidated assistant message serves as confirmation.
  if (text) {
    return {
      type: "assistant",
      content: text,
      prUrl: prUrl ?? detectPrUrl(text),
      raw: obj,
    };
  }

  // No text, only tools — emit as system so it's not lost
  if (toolBlocks.length > 0) {
    const names = toolBlocks.map((b) => b["name"] as string).join(", ");
    return {
      type: "assistant",
      content: `[tools: ${names}]`,
      prUrl,
      raw: obj,
    };
  }

  return null;
}

// ── result ────────────────────────────────────────────────────────────

function parseResultMessage(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const resultText = typeof obj["result"] === "string" ? obj["result"] : null;
  const isError = obj["is_error"] as boolean | undefined;

  const usage = obj["usage"] as Record<string, unknown> | undefined;
  const modelUsage = obj["modelUsage"] as Record<string, unknown> | undefined;

  // Extract cost info
  let model = "unknown";
  if (modelUsage) {
    const models = Object.keys(modelUsage);
    if (models[0]) model = models[0];
  }

  const cost: CostInfo = {
    inputTokens: numOrZero(usage?.["input_tokens"]),
    outputTokens: numOrZero(usage?.["output_tokens"]),
    cacheReadTokens: numOrZero(usage?.["cache_read_input_tokens"]),
    cacheCreateTokens: numOrZero(usage?.["cache_creation_input_tokens"]),
    costUsd: numOrZero(obj["total_cost_usd"]),
    durationMs: numOrZero(obj["duration_ms"]),
    apiDurationMs: numOrZero(obj["duration_api_ms"]),
    numTurns: numOrZero(obj["num_turns"]),
    model,
  };

  // Also pull per-model cost if available (more accurate for multi-model)
  if (modelUsage) {
    let totalIn = 0;
    let totalOut = 0;
    let totalCost = 0;
    for (const data of Object.values(modelUsage)) {
      const d = data as Record<string, unknown>;
      totalIn += numOrZero(d["inputTokens"]);
      totalOut += numOrZero(d["outputTokens"]);
      totalCost += numOrZero(d["costUSD"]);
    }
    if (totalIn > 0) cost.inputTokens = totalIn;
    if (totalOut > 0) cost.outputTokens = totalOut;
    if (totalCost > 0) cost.costUsd = totalCost;
  }

  return {
    type: "result",
    content: isError
      ? `error: ${resultText ?? "unknown error"}`
      : resultText ?? "completed",
    cost,
    prUrl: prUrl ?? (resultText ? detectPrUrl(resultText) : undefined),
    raw: obj,
  };
}

// ── Legacy --output-format json compat ────────────────────────────────

function parseLegacyAssistant(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  let content: string;
  if (typeof obj["content"] === "string") {
    content = obj["content"];
  } else if (typeof obj["text"] === "string") {
    content = obj["text"];
  } else {
    const msg = obj["message"] as Record<string, unknown> | undefined;
    const msgContent = msg?.["content"];
    if (Array.isArray(msgContent)) {
      content = (msgContent as Array<{ type: string; text?: string }>)
        .filter((c) => c.type === "text" && typeof c.text === "string")
        .map((c) => c.text!)
        .join("");
    } else {
      content = JSON.stringify(obj["content"] ?? obj);
    }
  }
  return { type: "assistant", content, prUrl, raw: obj };
}

function parseLegacyToolUse(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const toolName = (obj["name"] ?? obj["tool_name"]) as string | undefined;
  const toolInput = (obj["input"] ?? obj["tool_input"]) as Record<string, unknown> | undefined;
  const toolCallId = obj["id"] as string | undefined;
  return {
    type: "tool_use",
    content: `Tool: ${toolName ?? "unknown"}`,
    toolName,
    toolCallId,
    toolInput,
    filePath: extractFilePath(toolName, toolInput),
    command: extractCommand(toolName, toolInput),
    prUrl,
    raw: obj,
  };
}

function parseLegacyToolResult(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const content =
    typeof obj["content"] === "string"
      ? obj["content"]
      : typeof obj["output"] === "string"
        ? obj["output"]
        : JSON.stringify(obj["content"] ?? obj["output"] ?? obj);
  return { type: "tool_result", content, prUrl, raw: obj };
}

function parseLegacySystem(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const content =
    typeof obj["message"] === "string"
      ? obj["message"]
      : typeof obj["content"] === "string"
        ? obj["content"]
        : JSON.stringify(obj);
  return { type: "system", content, prUrl, raw: obj };
}

// ── Chunk parser ──────────────────────────────────────────────────────

/**
 * Parse multiple NDJSON lines (buffer may contain partial lines).
 * Returns parsed messages and any remaining incomplete line.
 */
export function parseChunk(
  buffer: string,
): { messages: ParsedMessage[]; remainder: string } {
  const lines = buffer.split("\n");
  const remainder = lines.pop() ?? "";
  const messages: ParsedMessage[] = [];

  for (const line of lines) {
    const parsed = parseLine(line);
    if (parsed) messages.push(parsed);
  }

  return { messages, remainder };
}

// ── Utilities ─────────────────────────────────────────────────────────

function numOrZero(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

function extractFilePath(
  toolName: string | undefined,
  input: Record<string, unknown> | undefined,
): string | undefined {
  if (!input) return undefined;
  if (
    toolName === "Write" ||
    toolName === "Edit" ||
    toolName === "Read" ||
    toolName === "file_editor" ||
    toolName === "write_file" ||
    toolName === "read_file"
  ) {
    return (input["file_path"] ?? input["path"] ?? input["filePath"]) as string | undefined;
  }
  return undefined;
}

function extractCommand(
  toolName: string | undefined,
  input: Record<string, unknown> | undefined,
): string | undefined {
  if (!input) return undefined;
  if (toolName === "Bash" || toolName === "bash" || toolName === "execute") {
    return (input["command"] ?? input["cmd"]) as string | undefined;
  }
  return undefined;
}
