import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

export interface McpConfigOptions {
  workspaceId?: string;
  projectId?: string;
  threadId?: string;
}

/**
 * Generate MCP config for local CLI usage.
 * Reads credentials from ~/.fennec/credentials.json or FENNEC_TOKEN env var.
 * Reads API URL from ~/.fennec/config.json or defaults to http://localhost:3001/api.
 * Writes JSON to /tmp/fennec-mcp-<sessionId>.json and returns the path.
 */
export function generateMcpConfig(options: McpConfigOptions = {}): string {
  // Resolve auth token
  const token = resolveAuthToken();
  if (!token) {
    throw new Error(
      'No Fennec auth token found. Set FENNEC_TOKEN env var or create ~/.fennec/credentials.json with { "token": "..." }',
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

  // Check ~/.fennec/credentials.json
  const credentialsPath = join(homedir(), ".fennec", "credentials.json");
  if (existsSync(credentialsPath)) {
    try {
      const credentials = JSON.parse(readFileSync(credentialsPath, "utf-8"));
      if (credentials.token) {
        return credentials.token;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  return null;
}

function resolveApiUrl(): string {
  // Check ~/.fennec/config.json
  const configPath = join(homedir(), ".fennec", "config.json");
  if (existsSync(configPath)) {
    try {
      const config = JSON.parse(readFileSync(configPath, "utf-8"));
      if (config.apiUrl) {
        return config.apiUrl;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // Default to local API server
  return "http://localhost:3001/api";
}
