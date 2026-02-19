import { z } from "zod";

export const defaultUnixSocketPath = "/tmp/fennec-daemon.sock";

/** Increment this when you make a breaking change to the daemon protocol. */
export const DAEMON_VERSION = "1";

/** Supported AI agent types */
export type AIAgent = "claudeCode" | "gemini" | "codex" | "amp" | "opencode";

export const AIAgentSchema = z.enum([
  "claudeCode",
  "gemini",
  "codex",
  "amp",
  "opencode",
]);

// ---------- Incoming daemon message schemas ----------

export const DaemonMessageClaudeSchema = z.object({
  type: z.literal("claude"),
  token: z.string(),
  prompt: z.string(),
  model: z.string(),
  agent: AIAgentSchema,
  sessionId: z.string().nullable(),
  threadId: z.string(),
  threadChatId: z.string(),
  permissionMode: z.enum(["allowAll", "plan"]).optional(),
  systemPrompt: z.string().optional(),
});

export const DaemonMessagePingSchema = z.object({
  type: z.literal("ping"),
  threadId: z.null().optional(),
  threadChatId: z.null().optional(),
  token: z.null().optional(),
});

export const DaemonMessageKillSchema = z.object({
  type: z.literal("kill"),
  threadId: z.null().optional(),
  threadChatId: z.null().optional(),
  token: z.null().optional(),
});

export const DaemonMessageStopSchema = z.object({
  type: z.literal("stop"),
  threadId: z.string(),
  threadChatId: z.string(),
  token: z.string(),
});

export const DaemonMessageSchema = z.union([
  DaemonMessageClaudeSchema,
  DaemonMessageKillSchema,
  DaemonMessageStopSchema,
  DaemonMessagePingSchema,
]);

export type DaemonMessageClaude = z.infer<typeof DaemonMessageClaudeSchema>;
export type DaemonMessageStop = z.infer<typeof DaemonMessageStopSchema>;
export type DaemonMessagePing = z.infer<typeof DaemonMessagePingSchema>;
export type DaemonMessage = z.infer<typeof DaemonMessageSchema>;

// ---------- Claude CLI stream-json output types ----------

/**
 * Messages emitted by the Claude CLI in `--output-format stream-json` mode.
 * The daemon parses these from stdout and forwards them to the API.
 */
export type ClaudeMessage =
  | {
      type: "assistant";
      message: { role: "assistant"; content: unknown[] };
      parent_tool_use_id: string | null;
      session_id: string;
    }
  | {
      type: "user";
      message: { role: "user"; content: unknown[] };
      parent_tool_use_id: string | null;
      session_id: string;
    }
  | {
      type: "custom-stop";
      session_id: null;
      duration_ms: number;
    }
  | {
      type: "custom-error";
      session_id: null;
      duration_ms: number;
      error_info?: string;
    }
  | {
      type: "result";
      subtype: "success";
      total_cost_usd: number;
      duration_ms: number;
      duration_api_ms: number;
      is_error: boolean;
      num_turns: number;
      result: string;
      session_id: string;
    }
  | {
      type: "result";
      subtype: "error_max_turns";
      total_cost_usd: number;
      duration_ms: number;
      duration_api_ms: number;
      is_error: boolean;
      num_turns: number;
      session_id: string;
    }
  | {
      type: "result";
      is_error: true;
      subtype: "error_during_execution";
      duration_ms: number;
      num_turns: number;
      error: string;
      session_id: string;
    }
  | {
      type: "system";
      subtype: "init";
      session_id: string;
      tools: string[];
      mcp_servers: { name: string; status: string }[];
    };

// ---------- Daemon event API body ----------

/** Payload POSTed to the backend `/api/daemon-event` endpoint. */
export type DaemonEventAPIBody = {
  threadId: string;
  threadChatId: string;
  messages: ClaudeMessage[];
  timezone: string;
  messageId?: string;
  /** W3C traceparent header for distributed tracing. */
  traceparent?: string;
};
