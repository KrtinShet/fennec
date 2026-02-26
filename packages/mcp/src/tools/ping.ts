import type { ToolDefinition } from "../types.js";

export const ping: ToolDefinition<Record<string, never>> = {
  name: "fennec_ping",
  description: "Check if the Fennec daemon is running and return its health status",
  inputSchema: {},
  async handler(_args, client) {
    const health = await client.get("/api/health");
    return JSON.stringify(health, null, 2);
  },
};
