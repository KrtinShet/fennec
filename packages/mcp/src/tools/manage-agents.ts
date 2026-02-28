import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const manageAgents: ToolDefinition = {
  name: "fennec_manage_agents",
  description:
    "Manage running agents. Actions: 'list' all agents, 'get' a specific agent's status, 'send' a message to a running agent, or 'kill' an agent.",
  inputSchema: {
    action: z.enum(["list", "get", "send", "kill"]).describe("Action to perform"),
    sessionId: z.string().optional().describe("Agent session ID (required for get, send, kill)"),
    message: z.string().optional().describe("Message to send (required for send action)"),
  },
  async handler(args, client) {
    const { action, sessionId, message } = args as {
      action: "list" | "get" | "send" | "kill";
      sessionId?: string;
      message?: string;
    };

    switch (action) {
      case "list": {
        const agents = await client.get("/api/agents");
        return JSON.stringify(agents, null, 2);
      }

      case "get": {
        if (!sessionId) return JSON.stringify({ error: "sessionId is required for 'get' action" });
        const agents = await client.get("/api/agents") as Array<Record<string, unknown>>;
        const agent = agents.find((a) => a.sessionId === sessionId);
        if (!agent) return JSON.stringify({ error: `Agent '${sessionId}' not found` });
        return JSON.stringify(agent, null, 2);
      }

      case "send": {
        if (!sessionId) return JSON.stringify({ error: "sessionId is required for 'send' action" });
        if (!message) return JSON.stringify({ error: "message is required for 'send' action" });
        const result = await client.post(`/api/agents/${sessionId}/send`, { message });
        return JSON.stringify(result, null, 2);
      }

      case "kill": {
        if (!sessionId) return JSON.stringify({ error: "sessionId is required for 'kill' action" });
        const result = await client.delete(`/api/agents/${sessionId}`);
        return JSON.stringify(result, null, 2);
      }
    }
  },
};
