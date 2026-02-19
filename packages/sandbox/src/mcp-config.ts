/** Path where the MCP server binary lives inside sandboxes. */
const MCP_SERVER_PATH = "/home/user/.fennec/mcp-server.mjs";

export interface McpConfigOptions {
  token: string;
  apiUrl: string;
  workspaceId: string;
  projectId?: string;
  threadId?: string;
}

/**
 * Generate MCP config JSON for the Claude CLI --mcp-config flag.
 * This tells the agent about the Fennec MCP server running locally in the sandbox.
 */
export function buildMcpConfig(
  options: McpConfigOptions,
): Record<string, unknown> {
  const env: Record<string, string> = {
    FENNEC_TOKEN: options.token,
    FENNEC_API_URL: options.apiUrl,
    FENNEC_WORKSPACE_ID: options.workspaceId,
  };

  if (options.projectId) {
    env.FENNEC_PROJECT_ID = options.projectId;
  }
  if (options.threadId) {
    env.FENNEC_THREAD_ID = options.threadId;
  }

  return {
    mcpServers: {
      fennec: {
        command: "node",
        args: [MCP_SERVER_PATH],
        env,
      },
    },
  };
}
