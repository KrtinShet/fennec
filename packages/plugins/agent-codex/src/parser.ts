/**
 * NDJSON parser for OpenAI Codex CLI `codex exec --json` output.
 *
 * Codex CLI emits these top-level event types:
 *
 *   thread.started     — session initialized
 *   item.started       — agent begins a message or tool call
 *   item.updated       — partial content update
 *   item.completed     — full message or tool result (subtypes: agent_message, command_execution, file_change)
 *   turn.completed     — agent turn finished (final summary)
 *   error              — error event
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
  /** Session metadata (only present on type "system" from thread.started) */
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
 * Parse a single NDJSON line from Codex CLI's `--json` output.
 * Returns null for lines that should be skipped (empty, unrecognized lifecycle events).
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
    case "thread.started":
      return parseThreadStarted(obj, prUrl);

    case "item.completed":
      return parseItemCompleted(obj, prUrl);

    case "item.started":
      return parseItemStarted(obj, prUrl);

    case "turn.completed":
      return parseTurnCompleted(obj, prUrl);

    case "error":
      return parseError(obj, prUrl);

    // item.updated — partial content, skip to avoid duplication with item.completed
    case "item.updated":
      return null;

    default:
      return { type: "unknown", content: JSON.stringify(obj), prUrl, raw: obj };
  }
}

// ── thread.started ───────────────────────────────────────────────────

function parseThreadStarted(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const threadId = (obj["thread_id"] as string) ?? "";
  const model = (obj["model"] as string) ?? "";
  const session: SessionInfo = {
    sessionId: threadId,
    model,
    tools: [],
    permissionMode: "dangerously-bypass",
    version: (obj["version"] as string) ?? "",
  };
  return {
    type: "system",
    content: `thread.started: model=${model} thread=${threadId}`,
    session,
    prUrl,
    raw: obj,
  };
}

// ── item.completed ───────────────────────────────────────────────────

function parseItemCompleted(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage | null {
  const item = obj["item"] as Record<string, unknown> | undefined;
  if (!item) return null;

  const itemType = item["type"] as string | undefined;

  switch (itemType) {
    case "agent_message":
    case "message": {
      const content = extractTextContent(item);
      return {
        type: "assistant",
        content: content || "[empty message]",
        prUrl: prUrl ?? detectPrUrl(content),
        raw: obj,
      };
    }

    case "command_execution": {
      const command = (item["command"] as string) ?? "";
      const exitCode = item["exit_code"] as number | undefined;
      return {
        type: "tool_use",
        content: `Command: ${command}`,
        toolName: "command_execution",
        toolCallId: item["id"] as string | undefined,
        command,
        toolInput: { command, exit_code: exitCode },
        prUrl,
        raw: obj,
      };
    }

    case "file_change": {
      const filePath = (item["file_path"] as string) ?? "";
      const changeType = (item["change_type"] as string) ?? "modify";
      return {
        type: "tool_use",
        content: `File ${changeType}: ${filePath}`,
        toolName: "file_change",
        toolCallId: item["id"] as string | undefined,
        filePath,
        toolInput: { file_path: filePath, change_type: changeType },
        prUrl,
        raw: obj,
      };
    }

    default:
      return null;
  }
}

// ── item.started ─────────────────────────────────────────────────────

function parseItemStarted(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage | null {
  const item = obj["item"] as Record<string, unknown> | undefined;
  if (!item) return null;

  const itemType = item["type"] as string | undefined;

  if (itemType === "command_execution") {
    const command = (item["command"] as string) ?? "";
    return {
      type: "tool_use",
      content: `Starting command: ${command}`,
      toolName: "command_execution",
      toolCallId: item["id"] as string | undefined,
      command,
      prUrl,
      raw: obj,
    };
  }

  if (itemType === "file_change") {
    const filePath = (item["file_path"] as string) ?? "";
    return {
      type: "tool_use",
      content: `Starting file change: ${filePath}`,
      toolName: "file_change",
      filePath,
      prUrl,
      raw: obj,
    };
  }

  return null;
}

// ── turn.completed ───────────────────────────────────────────────────

function parseTurnCompleted(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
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
    numTurns: numOrZero(obj["num_turns"] ?? 1),
    model,
  };

  return {
    type: "result",
    content: "turn completed",
    cost,
    prUrl,
    raw: obj,
  };
}

// ── error ────────────────────────────────────────────────────────────

function parseError(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const message = (obj["message"] as string) ?? (obj["error"] as string) ?? "unknown error";
  return {
    type: "system",
    content: `error: ${message}`,
    prUrl,
    raw: obj,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────

function extractTextContent(item: Record<string, unknown>): string {
  // Try direct content field
  if (typeof item["content"] === "string") return item["content"];

  // Try content array (like Anthropic format)
  const contentBlocks = item["content"] as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(contentBlocks)) {
    const texts: string[] = [];
    for (const block of contentBlocks) {
      if (block["type"] === "text" && typeof block["text"] === "string") {
        texts.push(block["text"]);
      } else if (typeof block["text"] === "string") {
        texts.push(block["text"]);
      }
    }
    if (texts.length > 0) return texts.join("");
  }

  // Try message.content
  const message = item["message"] as Record<string, unknown> | undefined;
  if (message) {
    if (typeof message["content"] === "string") return message["content"];
    const msgBlocks = message["content"] as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(msgBlocks)) {
      return msgBlocks
        .filter((b) => b["type"] === "text" && typeof b["text"] === "string")
        .map((b) => b["text"] as string)
        .join("");
    }
  }

  // Try text field
  if (typeof item["text"] === "string") return item["text"];

  return "";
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
