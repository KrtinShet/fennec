// JSONL output parser for Claude Code CLI structured output

export interface ParsedMessage {
  type: "assistant" | "tool_use" | "tool_result" | "system" | "unknown";
  content: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  filePath?: string;
  command?: string;
  prUrl?: string;
  raw: unknown;
}

const PR_URL_RE = /https:\/\/github\.com\/[^\s"')\]]+\/pull\/\d+/g;

/**
 * Parse a single JSONL line from Claude Code's `--output-format json` output.
 * Claude Code emits one JSON object per line with varying shapes.
 */
export function parseLine(line: string): ParsedMessage | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    // Not valid JSON — could be plain text output, treat as assistant message
    const prUrls = trimmed.match(PR_URL_RE);
    return {
      type: "assistant",
      content: trimmed,
      prUrl: prUrls?.[0],
      raw: trimmed,
    };
  }

  // Detect PR URLs from any string fields
  const jsonStr = trimmed;
  const prUrls = jsonStr.match(PR_URL_RE);
  const prUrl = prUrls?.[0];

  // Claude Code --output-format json emits objects with a "type" field
  const msgType = obj.type as string | undefined;

  // Assistant text message
  if (msgType === "assistant" || msgType === "text") {
    let content: string;
    if (typeof obj.content === "string") {
      content = obj.content;
    } else if (typeof obj.text === "string") {
      content = obj.text;
    } else {
      // stream-json format: { type: "assistant", message: { content: [{ type: "text", text: "..." }] } }
      const msg = obj.message as Record<string, unknown> | undefined;
      const msgContent = msg?.content;
      if (Array.isArray(msgContent)) {
        content = (msgContent as Array<{ type: string; text?: string }>)
          .filter((c) => c.type === "text" && typeof c.text === "string")
          .map((c) => c.text!)
          .join("");
      } else if (typeof msg?.result === "string") {
        content = msg.result;
      } else {
        content = JSON.stringify(obj.content ?? obj);
      }
    }
    return { type: "assistant", content, prUrl, raw: obj };
  }

  // Tool use
  if (msgType === "tool_use") {
    const toolName = (obj.name ?? obj.tool_name) as string | undefined;
    const toolInput = (obj.input ?? obj.tool_input) as
      | Record<string, unknown>
      | undefined;
    const filePath = extractFilePath(toolName, toolInput);
    const command = extractCommand(toolName, toolInput);
    return {
      type: "tool_use",
      content: `Tool: ${toolName ?? "unknown"}`,
      toolName,
      toolInput,
      filePath,
      command,
      prUrl,
      raw: obj,
    };
  }

  // Tool result
  if (msgType === "tool_result") {
    const content =
      typeof obj.content === "string"
        ? obj.content
        : typeof obj.output === "string"
          ? obj.output
          : JSON.stringify(obj.content ?? obj.output ?? obj);
    return { type: "tool_result", content, prUrl, raw: obj };
  }

  // System messages (errors, status, etc.)
  if (msgType === "system" || msgType === "error" || msgType === "status") {
    const content =
      typeof obj.message === "string"
        ? obj.message
        : typeof obj.content === "string"
          ? obj.content
          : JSON.stringify(obj);
    return { type: "system", content, prUrl, raw: obj };
  }

  // Result message (final output from --print mode)
  if (msgType === "result") {
    const content =
      typeof obj.result === "string"
        ? obj.result
        : typeof obj.content === "string"
          ? obj.content
          : JSON.stringify(obj.result ?? obj);
    return { type: "assistant", content, prUrl, raw: obj };
  }

  // Unknown structure — pass through
  return {
    type: "unknown",
    content: JSON.stringify(obj),
    prUrl,
    raw: obj,
  };
}

/**
 * Parse multiple JSONL lines (buffer may contain partial lines).
 * Returns parsed messages and any remaining incomplete line.
 */
export function parseChunk(
  buffer: string,
): { messages: ParsedMessage[]; remainder: string } {
  const lines = buffer.split("\n");
  // Last element might be incomplete
  const remainder = lines.pop() ?? "";
  const messages: ParsedMessage[] = [];

  for (const line of lines) {
    const parsed = parseLine(line);
    if (parsed) messages.push(parsed);
  }

  return { messages, remainder };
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
    return (input.file_path ?? input.path ?? input.filePath) as
      | string
      | undefined;
  }
  return undefined;
}

function extractCommand(
  toolName: string | undefined,
  input: Record<string, unknown> | undefined,
): string | undefined {
  if (!input) return undefined;
  if (toolName === "Bash" || toolName === "bash" || toolName === "execute") {
    return (input.command ?? input.cmd) as string | undefined;
  }
  return undefined;
}
