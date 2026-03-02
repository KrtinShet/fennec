import type { z } from "zod";

/**
 * Configuration for the Fennec MCP server.
 */
export interface FennecMCPConfig {
  /** Base URL of the Fennec daemon HTTP API. */
  daemonUrl: string;
  /** Optional auth token sent as Bearer header on all daemon API requests. */
  authToken?: string;
}

/**
 * Zod raw shape compatible with the MCP SDK's tool registration.
 * This is the shape object { key: z.string() }, NOT z.object({}).
 */
export type ZodRawShape = Record<string, z.ZodTypeAny>;

/**
 * Definition for a single MCP tool.
 * Each tool file in tools/ exports one of these.
 */
export interface ToolDefinition<T extends ZodRawShape = ZodRawShape> {
  name: string;
  description: string;
  inputSchema: T;
  handler: (args: Record<string, unknown>, client: DaemonClient) => Promise<string>;
}

/**
 * Interface for the daemon HTTP client used by tool handlers.
 */
export interface DaemonClient {
  get<T = unknown>(path: string): Promise<T>;
  post<T = unknown>(path: string, body?: unknown): Promise<T>;
  patch<T = unknown>(path: string, body?: unknown): Promise<T>;
  delete<T = unknown>(path: string): Promise<T>;
}
