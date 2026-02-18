import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { loadConfig } from "./config.js";

export interface McpConfigOptions {
  workspaceId?: string;
  projectId?: string;
  threadId?: string;
}

/**
 * Generate MCP config for local CLI usage.
 * Reads token from ~/.fennec/config.json (via loadConfig) or FENNEC_TOKEN env var.
 * Reads API URL from ~/.fennec/config.json or defaults to http://localhost:8889/api.
 * Writes JSON to /tmp/fennec-mcp-<sessionId>.json and returns the path.
 */
export function generateMcpConfig(options: McpConfigOptions = {}): string {
  // Resolve auth token
  const token = resolveAuthToken();
  if (!token) {
    throw new Error(
      "No Fennec auth token found. Set FENNEC_TOKEN env var or run `fennec auth login`.",
    );
  }

  // Resolve API URL
  const apiUrl = resolveApiUrl();

  // Build environment variables for MCP server
  const env: Record<string, string> = {
    FENNEC_TOKEN: token,
    FENNEC_API_URL: apiUrl,
  };

  if (options.workspaceId) {
    env.FENNEC_WORKSPACE_ID = options.workspaceId;
  }
  if (options.projectId) {
    env.FENNEC_PROJECT_ID = options.projectId;
  }
  if (options.threadId) {
    env.FENNEC_THREAD_ID = options.threadId;
  }

  // Generate MCP config
  const config = {
    mcpServers: {
      fennec: {
        command: "npx",
        args: ["@fennec/mcp-server"],
        env,
      },
    },
  };

  // Write to temp file
  const sessionId = randomUUID();
  const configPath = `/tmp/fennec-mcp-${sessionId}.json`;
  writeFileSync(configPath, JSON.stringify(config, null, 2));

  return configPath;
}

function resolveAuthToken(): string | null {
  // Check env var first
  if (process.env.FENNEC_TOKEN) {
    return process.env.FENNEC_TOKEN;
  }

  // Read from ~/.fennec/config.json (same file auth login writes to)
  const config = loadConfig();
  return config.token ?? null;
}

function resolveApiUrl(): string {
  // Read from ~/.fennec/config.json (uses apiEndpoint field, with default fallback)
  const config = loadConfig();
  return config.apiEndpoint;
}
