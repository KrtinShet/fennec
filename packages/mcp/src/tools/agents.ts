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

export const executeTaskGroup: ToolDefinition = {
  name: "fennec_execute_task_group",
  description:
    "Execute all tasks in a group sequentially. Creates one branch, one PR for all tasks.",
  inputSchema: {
    groupId: z.string().describe("ID of the task group to execute"),
  },
  async handler(args, client) {
    const { groupId } = args as { groupId: string };

    const result = await client.post(`/api/task-groups/${groupId}/execute`);
    return JSON.stringify(result, null, 2);
  },
};
