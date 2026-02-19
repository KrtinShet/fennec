import type { IDaemonRuntime } from "./runtime.types.js";

/** Supported agent types */
export type AgentType =
  | "claude"
  | "gemini"
  | "codex"
  | "amp"
  | "opencode"
  | "openai";

/** Options passed to an adapter when spawning an agent process */
export type AgentSpawnOptions = {
  runtime: IDaemonRuntime;
  prompt: string;
  sessionId: string | null;
  workDir?: string;
  envVars?: Record<string, string>;
  model: string;
  mcpConfigPath?: string | null;
  permissionMode?: "allowAll" | "plan";
  systemPrompt?: string;
};

/** Normalized message emitted by any agent adapter */
export type AgentMessage = {
  type: string;
  content: unknown;
  sessionId?: string | null;
  toolCalls?: unknown[];
  timestamp?: string;
};

/**
 * Interface that all agent adapters must implement.
 * Adapters translate between the daemon's generic spawn/parse protocol
 * and a specific agent CLI's command format and output schema.
 */
export interface IAgentAdapter {
  /** Unique agent type identifier */
  readonly agentType: AgentType;

  /** Build the shell command string to spawn the agent */
  buildCommand(options: AgentSpawnOptions): string | Promise<string>;

  /** Parse a single stdout line from the agent process into a structured object (or null to skip) */
  parseOutput(line: string): Record<string, unknown> | null;

  /** Return extra environment variables needed by this agent */
  getEnvVars(runtime: IDaemonRuntime): Record<string, string>;

  /** Return the config directory path for this agent (e.g. ~/.claude/) */
  getConfigDir(): string;

  /** Return the list of env var names required for this agent to function */
  getRequiredEnvVars(): string[];

  /** Called when a process is killed, for agent-specific cleanup (optional) */
  onProcessKilled?(
    runtime: IDaemonRuntime,
    sessionId: string | null,
  ): void | Promise<void>;
}
