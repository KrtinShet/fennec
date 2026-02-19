import type {
  ToolDefinition,
  ProtocolToolUse,
  ProtocolToolResult,
} from "@fennec/types";

// ─── Types ──────────────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
}

export interface ToolCallLog {
  toolName: string;
  inputHash: string;
  durationMs: number;
  success: boolean;
  timestamp: string;
}

// ─── ToolRouter ─────────────────────────────────────────────────────

/**
 * Routes and validates tool calls against registered tool definitions.
 * Maintains a registry of available tools per session and validates
 * tool call inputs against JSON Schema definitions.
 */
export class ToolRouter {
  private tools = new Map<string, ToolDefinition>();
  private logs: ToolCallLog[] = [];

  /** Register a tool definition. */
  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  /** Register multiple tool definitions at once. */
  registerAll(tools: ToolDefinition[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  /** Remove a tool by name. */
  unregister(name: string): void {
    this.tools.delete(name);
  }

  /** Get all registered tool definitions. */
  getToolDefinitions(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  /** Check if a tool is registered. */
  has(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Validate a tool call against its registered definition.
   * Checks: tool exists, required properties present, type mismatches.
   */
  validateToolCall(toolUse: ProtocolToolUse): ValidationResult {
    const errors: string[] = [];
    const def = this.tools.get(toolUse.name);

    if (!def) {
      return { valid: false, errors: [`Unknown tool: '${toolUse.name}'`] };
    }

    const schema = def.inputSchema;
    const args = toolUse.arguments;

    // Check required properties
    const required = schema.required as string[] | undefined;
    if (required) {
      for (const prop of required) {
        if (!(prop in args)) {
          errors.push(`Missing required argument: '${prop}'`);
        }
      }
    }

    // Check property types if properties are defined
    const properties = schema.properties as
      | Record<string, { type?: string }>
      | undefined;
    if (properties) {
      for (const [key, value] of Object.entries(args)) {
        const propSchema = properties[key];
        if (propSchema?.type) {
          const actualType = Array.isArray(value) ? "array" : typeof value;
          if (propSchema.type !== actualType) {
            errors.push(
              `Argument '${key}' expected type '${propSchema.type}', got '${actualType}'`,
            );
          }
        }
      }
    }

    return errors.length > 0 ? { valid: false, errors } : { valid: true };
  }

  /**
   * Validate a tool result.
   * Checks: corresponding tool_use ID format, content is present.
   */
  validateToolResult(toolResult: ProtocolToolResult): ValidationResult {
    const errors: string[] = [];

    if (!toolResult.toolUseId) {
      errors.push("Missing toolUseId");
    }

    if (typeof toolResult.content !== "string") {
      errors.push("Tool result content must be a string");
    }

    if (typeof toolResult.isError !== "boolean") {
      errors.push("Tool result isError must be a boolean");
    }

    return errors.length > 0 ? { valid: false, errors } : { valid: true };
  }

  // ─── Tool Call Logging ──────────────────────────────────────────

  /** Log a tool call execution. */
  logToolCall(
    toolName: string,
    args: Record<string, unknown>,
    durationMs: number,
    success: boolean,
  ): void {
    this.logs.push({
      toolName,
      inputHash: simpleHash(JSON.stringify(args)),
      durationMs,
      success,
      timestamp: new Date().toISOString(),
    });
  }

  /** Get all tool call logs. */
  getLogs(): ToolCallLog[] {
    return [...this.logs];
  }

  /** Get tool call frequency map (tool name -> call count). */
  getToolCallFrequency(): Map<string, number> {
    const freq = new Map<string, number>();
    for (const log of this.logs) {
      freq.set(log.toolName, (freq.get(log.toolName) ?? 0) + 1);
    }
    return freq;
  }

  /** Clear logs. */
  clearLogs(): void {
    this.logs = [];
  }
}

// ─── Format Translation ─────────────────────────────────────────────

/**
 * Translate a protocol ToolUse event to Claude's native tool_use format.
 */
export function toClaudeToolUse(toolUse: ProtocolToolUse): {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
} {
  return {
    type: "tool_use",
    id: toolUse.id,
    name: toolUse.name,
    input: toolUse.arguments,
  };
}

/**
 * Translate a Claude tool_use block to a protocol ToolUse event.
 */
export function fromClaudeToolUse(block: {
  id: string;
  name: string;
  input: Record<string, unknown>;
}): Pick<ProtocolToolUse, "id" | "name" | "arguments"> {
  return {
    id: block.id,
    name: block.name,
    arguments: block.input,
  };
}

/**
 * Translate a protocol ToolUse event to OpenAI's function_call format.
 */
export function toOpenAIToolCall(toolUse: ProtocolToolUse): {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
} {
  return {
    id: toolUse.id,
    type: "function",
    function: {
      name: toolUse.name,
      arguments: JSON.stringify(toolUse.arguments),
    },
  };
}

/**
 * Translate an OpenAI tool call to protocol format.
 */
export function fromOpenAIToolCall(tc: {
  id: string;
  function: { name: string; arguments: string };
}): Pick<ProtocolToolUse, "id" | "name" | "arguments"> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(tc.function.arguments);
  } catch {
    args = { raw: tc.function.arguments };
  }
  return {
    id: tc.id,
    name: tc.function.name,
    arguments: args,
  };
}

/**
 * Translate a protocol ToolUse event to Gemini's functionCall format.
 */
export function toGeminiFunctionCall(toolUse: ProtocolToolUse): {
  functionCall: { name: string; args: Record<string, unknown> };
} {
  return {
    functionCall: {
      name: toolUse.name,
      args: toolUse.arguments,
    },
  };
}

/**
 * Translate a Gemini functionCall to protocol format.
 */
export function fromGeminiFunctionCall(fc: {
  name: string;
  args: Record<string, unknown>;
}): Pick<ProtocolToolUse, "id" | "name" | "arguments"> {
  return {
    id: `gemini-${Date.now()}`,
    name: fc.name,
    arguments: fc.args,
  };
}

// ─── Helpers ────────────────────────────────────────────────────────

/** Simple hash for logging purposes. Not cryptographic. */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32-bit integer
  }
  return hash.toString(16);
}
