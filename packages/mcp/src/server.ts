import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createDaemonClient } from "./client.js";
import { allTools } from "./tools/index.js";
import type { DaemonClient, FennecMCPConfig } from "./types.js";

/**
 * Creates and configures the Fennec MCP server with all tools registered.
 */
export function createFennecMCPServer(config: FennecMCPConfig): {
  server: McpServer;
  client: DaemonClient;
} {
  const client = createDaemonClient(config.daemonUrl, config.authToken);

  const server = new McpServer(
    { name: "fennec", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  for (const tool of allTools) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
      },
      async (args) => {
        try {
          const result = await tool.handler(args as Record<string, unknown>, client);
          return { content: [{ type: "text" as const, text: result }] };
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            content: [{ type: "text" as const, text: `Error: ${message}` }],
            isError: true,
          };
        }
      },
    );
  }

  return { server, client };
}
