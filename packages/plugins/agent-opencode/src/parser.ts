/**
 * NDJSON parser for OpenCode CLI `opencode run --format json` output.
 *
 * OpenCode CLI emits these top-level event types:
 *
 *   step_start                — a new step/turn begins
 *   message.part.updated      — streaming content update (subtypes: text, tool, thinking)
 *   step_finish               — step completed with usage summary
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
  /** Session metadata (only present on type "system" from step_start) */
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
 * Parse a single NDJSON line from OpenCode CLI's `--format json` output.
 * Returns null for lines that should be skipped (empty).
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
    case "step_start":
      return parseStepStart(obj, prUrl);

    case "message.part.updated":
      return parseMessagePartUpdated(obj, prUrl);

    case "step_finish":
      return parseStepFinish(obj, prUrl);

    default:
      return { type: "unknown", content: JSON.stringify(obj), prUrl, raw: obj };
  }
}

// ── step_start ───────────────────────────────────────────────────────

function parseStepStart(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage {
  const stepId = (obj["step_id"] as string) ?? "";
  const model = (obj["model"] as string) ?? "";

  const session: SessionInfo = {
    sessionId: stepId,
    model,
    tools: (obj["tools"] as string[]) ?? [],
    permissionMode: "",
    version: (obj["version"] as string) ?? "",
  };

  return {
    type: "system",
    content: `step_start: step=${stepId} model=${model}`,
    session,
    prUrl,
    raw: obj,
  };
}

// ── message.part.updated ─────────────────────────────────────────────

function parseMessagePartUpdated(
  obj: Record<string, unknown>,
  prUrl: string | undefined,
): ParsedMessage | null {
  const part = obj["part"] as Record<string, unknown> | undefined;
  if (!part) return null;

  const partType = (part["type"] as string) ?? (obj["subtype"] as string) ?? "";

  switch (partType) {
    case "text": {
      const content = (part["content"] as string) ?? (part["text"] as string) ?? "";
      return {
        type: "text_delta",
        content,
        prUrl: prUrl ?? detectPrUrl(content),
        raw: obj,
      };
    }

    case "tool":
    case "tool_use": {
      const toolName = (part["name"] as string) ?? (part["tool_name"] as string) ?? "unknown";
      const toolCallId = part["id"] as string | undefined;
      const toolInput = (part["input"] ?? part["parameters"]) as Record<string, unknown> | undefined;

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

    case "thinking": {
      // Thinking blocks — skip to avoid noise (not user-facing content)
      return null;
    }

    default:
      return null;
  }
}

// ── step_finish ──────────────────────────────────────────────────────

function parseStepFinish(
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

  const resultText = typeof obj["result"] === "string" ? obj["result"] : null;
  const isError = obj["is_error"] as boolean | undefined;

  return {
    type: "result",
    content: isError
      ? `error: ${resultText ?? "unknown error"}`
      : resultText ?? "step completed",
    cost,
    prUrl,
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
    toolName === "write" ||
    toolName === "read" ||
    toolName === "edit" ||
    toolName === "file_write" ||
    toolName === "file_read" ||
    toolName === "file_edit"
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
  if (toolName === "bash" || toolName === "shell" || toolName === "execute") {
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
