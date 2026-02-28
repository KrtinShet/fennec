import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const executeTask: ToolDefinition = {
  name: "fennec_execute_task",
  description:
    "Trigger execution of a task by spawning an agent to work on it. Returns immediately with status and stream URLs (non-blocking). Use the statusUrl to poll progress or streamUrl for real-time SSE output. Will return a 409 error if the task is already being executed. Optionally override which agent/runtime/workspace plugins to use for this execution.",
  inputSchema: {
    taskId: z.string().describe("ID of the task to execute"),
    agentPlugin: z.string().optional().describe("Override agent plugin (e.g. 'claude-code', 'codex', 'gemini', 'opencode')"),
    runtimePlugin: z.string().optional().describe("Override runtime plugin (e.g. 'process', 'docker', 'ssh')"),
    workspacePlugin: z.string().optional().describe("Override workspace plugin (e.g. 'worktree', 'docker-volume', 'tmpdir-clone')"),
  },
  async handler(args, client) {
    const { taskId, agentPlugin, runtimePlugin, workspacePlugin } = args as {
      taskId: string;
      agentPlugin?: string;
      runtimePlugin?: string;
      workspacePlugin?: string;
    };

    try {
      const body: Record<string, string> = {};
      if (agentPlugin) body["agentPlugin"] = agentPlugin;
      if (runtimePlugin) body["runtimePlugin"] = runtimePlugin;
      if (workspacePlugin) body["workspacePlugin"] = workspacePlugin;

      const result = await client.post(`/api/tasks/${taskId}/execute`, Object.keys(body).length > 0 ? body : undefined);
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
