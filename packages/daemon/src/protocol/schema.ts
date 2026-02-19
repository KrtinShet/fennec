import { z } from "zod";
import type {
  AgentConfig,
  AgentInput,
  AgentMessage,
  AgentCapabilities,
  ProtocolEvent,
  ToolCall,
  ToolDefinition,
} from "@fennec/types";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";

// ─── Input Schemas ────────────────────────────────────────────────────

export const agentConfigSchema = z.object({
  model: z.string(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().optional(),
  permissionMode: z.enum(["allowAll", "plan"]).optional(),
  mcpConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  envVars: z.record(z.string(), z.string()).optional(),
}) satisfies z.ZodType<AgentConfig>;

export const toolCallSchema = z.object({
  id: z.string(),
  name: z.string(),
  input: z.record(z.string(), z.unknown()),
}) satisfies z.ZodType<ToolCall>;

export const agentMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  toolCalls: z.array(toolCallSchema).optional(),
}) satisfies z.ZodType<AgentMessage>;

export const toolDefinitionSchema = z.object({
  name: z.string(),
  description: z.string(),
  inputSchema: z.record(z.string(), z.unknown()),
}) satisfies z.ZodType<ToolDefinition>;

export const agentInputSchema = z.object({
  systemPrompt: z.string(),
  messages: z.array(agentMessageSchema),
  tools: z.array(toolDefinitionSchema),
  config: agentConfigSchema,
  sessionId: z.string().optional(),
}) satisfies z.ZodType<AgentInput>;

// ─── Protocol Event Schemas ───────────────────────────────────────────

const protocolVersionField = z.literal(AGENT_PROTOCOL_VERSION);

export const protocolTextDeltaSchema = z.object({
  type: z.literal("text_delta"),
  protocolVersion: protocolVersionField,
  content: z.string(),
  sessionId: z.string().optional(),
});

export const protocolToolUseSchema = z.object({
  type: z.literal("tool_use"),
  protocolVersion: protocolVersionField,
  id: z.string(),
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()),
  sessionId: z.string().optional(),
});

export const protocolToolResultSchema = z.object({
  type: z.literal("tool_result"),
  protocolVersion: protocolVersionField,
  toolUseId: z.string(),
  content: z.string(),
  isError: z.boolean(),
});

export const protocolErrorSchema = z.object({
  type: z.literal("error"),
  protocolVersion: protocolVersionField,
  code: z.string(),
  message: z.string(),
  retryable: z.boolean(),
});

export const protocolCostReportSchema = z.object({
  type: z.literal("cost_report"),
  protocolVersion: protocolVersionField,
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative().optional(),
  model: z.string(),
});

export const protocolStatusChangeSchema = z.object({
  type: z.literal("status_change"),
  protocolVersion: protocolVersionField,
  fromStatus: z.string(),
  toStatus: z.string(),
  sessionId: z.string().optional(),
});

export const protocolEventSchema = z.discriminatedUnion("type", [
  protocolTextDeltaSchema,
  protocolToolUseSchema,
  protocolToolResultSchema,
  protocolErrorSchema,
  protocolCostReportSchema,
  protocolStatusChangeSchema,
]) as z.ZodType<ProtocolEvent>;

// ─── Agent Capabilities Schema ────────────────────────────────────────

export const agentCapabilitiesSchema = z.object({
  streaming: z.boolean(),
  toolUse: z.boolean(),
  imageInput: z.boolean(),
  codeExecution: z.boolean(),
  mcpSupport: z.boolean(),
  supportedModels: z.array(z.string()),
}) satisfies z.ZodType<AgentCapabilities>;

// ─── Validation Functions ─────────────────────────────────────────────

/** Parse and validate a protocol event from unknown data. Throws on invalid input. */
export function parseProtocolEvent(data: unknown): ProtocolEvent {
  return protocolEventSchema.parse(data);
}

/** Validate agent input from unknown data. Throws on invalid input. */
export function validateAgentInput(data: unknown): AgentInput {
  return agentInputSchema.parse(data);
}
