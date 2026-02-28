/**
 * NDJSON parser for Gemini CLI `-o stream-json` output.
 *
 * The Gemini CLI emits these top-level event types:
 *
 *   init          — session initialized with model info
 *   message       — assistant text message
 *   tool_use      — tool invocation
 *   tool_result   — tool execution result
 *   result        — final summary with usage/cost
 *
 * This parser normalizes all of these into a flat ParsedMessage array.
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

function numOrZero(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

// --- Main parser ---

/**
 * Parse a single NDJSON line from Gemini CLI's `-o stream-json` output.
 * Returns null for lines that should be skipped (empty, rate_limit_event).
 */
export function parseLine(line: string): ParsedMessage | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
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
    case "init":
      return parseInit(obj, prUrl);

    case "message":
      return parseMessage(obj, prUrl);

    case "tool_use":
      return parseToolUse(obj, prUrl);

    case "tool_result":
      return parseToolResult(obj, prUrl);

    case "result":
      return parseResult(obj, prUrl);

    // Skip rate limit events
    case "rate_limit_event":
      return null;

    default:
      return { type: "unknown", content: JSON.stringify(obj), prUrl, raw: obj };
  }
}

// ── init ─────────────────────────────────────────────────────────────

function parseInit(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const model = (obj["model"] as string) ?? "";
  const sessionId = (obj["session_id"] as string) ?? "";
  const tools = (obj["tools"] as string[]) ?? [];
  const version = (obj["version"] as string) ?? "";

  const session: SessionInfo = {
    sessionId,
    model,
    tools,
    permissionMode: (obj["approval_mode"] as string) ?? "yolo",
    version,
  };

  return {
    type: "system",
    content: `init: model=${model} tools=${tools.length}`,
    session,
    prUrl,
    raw: obj,
  };
}

// ── message ──────────────────────────────────────────────────────────

function parseMessage(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  // Check if this is a streaming delta
  const isPartial = obj["partial"] === true;

  let content = "";
  if (typeof obj["content"] === "string") {
    content = obj["content"];
  } else if (typeof obj["text"] === "string") {
    content = obj["text"];
  } else {
    // Try message.content array
    const message = obj["message"] as Record<string, unknown> | undefined;
    const contentBlocks = message?.["content"] as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(contentBlocks)) {
      content = contentBlocks
        .filter((b) => b["type"] === "text" && typeof b["text"] === "string")
        .map((b) => b["text"] as string)
        .join("");
    }
  }

  return {
    type: isPartial ? "text_delta" : "assistant",
    content: content || "[empty message]",
    prUrl: prUrl ?? detectPrUrl(content),
    raw: obj,
  };
}

// ── tool_use ─────────────────────────────────────────────────────────

function parseToolUse(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const toolName = (obj["name"] as string) ?? (obj["tool_name"] as string) ?? "unknown";
  const toolCallId = obj["id"] as string | undefined;
  const toolInput = (obj["input"] ?? obj["parameters"]) as Record<string, unknown> | undefined;

  return {
    type: "tool_use",
    content: `Tool: ${toolName}`,
    toolName,
    toolCallId,
    toolInput,
    filePath: extractFilePath(toolName, toolInput),
    command: extractCommand(toolName, toolInput),
    prUrl,
    raw: obj,
  };
}

// ── tool_result ──────────────────────────────────────────────────────

function parseToolResult(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const content =
    typeof obj["content"] === "string"
      ? obj["content"]
      : typeof obj["output"] === "string"
        ? obj["output"]
        : JSON.stringify(obj["content"] ?? obj["output"] ?? obj);

  return {
    type: "tool_result",
    content,
    toolCallId: obj["tool_call_id"] as string | undefined,
    prUrl,
    raw: obj,
  };
}

// ── result ───────────────────────────────────────────────────────────

function parseResult(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const resultText = typeof obj["result"] === "string" ? obj["result"] : null;
  const isError = obj["is_error"] as boolean | undefined;

  const usage = obj["usage"] as Record<string, unknown> | undefined;
  const model = (obj["model"] as string) ?? "unknown";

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

// ── Helpers ──────────────────────────────────────────────────────────

function extractFilePath(
  toolName: string | undefined,
  input: Record<string, unknown> | undefined,
): string | undefined {
  if (!input) return undefined;
  if (
    toolName === "write_file" ||
    toolName === "read_file" ||
    toolName === "edit_file" ||
    toolName === "WriteFile" ||
    toolName === "ReadFile" ||
    toolName === "EditFile"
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
  if (toolName === "shell" || toolName === "execute_command" || toolName === "Shell" || toolName === "RunCommand") {
    return (input["command"] ?? input["cmd"]) as string | undefined;
  }
  return undefined;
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
