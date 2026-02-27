import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const executeTask: ToolDefinition = {
  name: "fennec_execute_task",
  description:
    "Trigger execution of a task by spawning an agent to work on it. Returns immediately with status and stream URLs (non-blocking). Use the statusUrl to poll progress or streamUrl for real-time SSE output. Will return a 409 error if the task is already being executed.",
  inputSchema: {
    taskId: z.string().describe("ID of the task to execute"),
  },
  async handler(args, client) {
    const { taskId } = args as { taskId: string };

    try {
      const result = await client.post(`/api/tasks/${taskId}/execute`);
      return JSON.stringify(result, null, 2);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return JSON.stringify({ error: message });
    }
  },
};

export const getAgentStatus: ToolDefinition = {
  name: "fennec_get_agent_status",
  description:
    "Get the status of active agents. If sessionId is provided, returns the status of that specific agent. Otherwise lists all active agents.",
  inputSchema: {
    sessionId: z
      .string()
      .optional()
      .describe("Optional agent session ID to filter by"),
  },
  async handler(args, client) {
    const { sessionId } = args as { sessionId?: string };

    const agents = (await client.get("/api/agents")) as Array<
      Record<string, unknown>
    >;

    if (sessionId) {
      const agent = agents.find((a) => a.sessionId === sessionId);
      if (!agent) {
        return JSON.stringify({ error: `Agent '${sessionId}' not found` });
      }
      return JSON.stringify(agent, null, 2);
    }

    return JSON.stringify(agents, null, 2);
  },
};

export const sendToAgent: ToolDefinition = {
  name: "fennec_send_to_agent",
  description:
    "Send a message to a running agent. Useful for providing additional context or instructions to an agent mid-execution.",
  inputSchema: {
    sessionId: z.string().describe("Agent session ID to send the message to"),
    message: z.string().describe("Message to send to the agent"),
  },
  async handler(args, client) {
    const { sessionId, message } = args as {
      sessionId: string;
      message: string;
    };

    try {
      const result = await client.post(`/api/agents/${sessionId}/send`, {
        message,
      });
      return JSON.stringify(result, null, 2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return JSON.stringify({ error: msg });
    }
  },
};

export const killAgent: ToolDefinition = {
  name: "fennec_kill_agent",
  description:
    "Kill a running agent. Stops the agent process immediately.",
  inputSchema: {
    sessionId: z.string().describe("Agent session ID to kill"),
  },
  async handler(args, client) {
    const { sessionId } = args as { sessionId: string };

    try {
      const result = await client.delete(`/api/agents/${sessionId}`);
      return JSON.stringify(result, null, 2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return JSON.stringify({ error: msg });
    }
  },
};
