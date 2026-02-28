import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const createTaskGroup: ToolDefinition = {
  name: "fennec_create_task_group",
  description:
    "Create a new task group in a Fennec project. Tasks in a group share one branch and produce one PR.",
  inputSchema: {
    projectId: z.string().describe("ID of the project to create the task group in"),
    title: z.string().describe("Group title (used as PR title)"),
    description: z.string().optional().describe("Group description"),
  },
  async handler(args, client) {
    const { projectId, title, description } = args as {
      projectId: string;
      title: string;
      description?: string;
    };

    const body: Record<string, unknown> = { projectId, title };
    if (description !== undefined) body.description = description;

    const group = await client.post("/api/task-groups", body);
    return JSON.stringify(group, null, 2);
  },
};

export const listTaskGroups: ToolDefinition = {
  name: "fennec_list_task_groups",
  description:
    "List task groups. Optionally filter by projectId or status.",
  inputSchema: {
    projectId: z.string().optional().describe("Filter by project ID"),
    status: z
      .enum(["open", "executing", "completed", "failed"])
      .optional()
      .describe("Filter by status"),
  },
  async handler(args, client) {
    const { projectId, status } = args as {
      projectId?: string;
      status?: string;
    };

    const params = new URLSearchParams();
    if (projectId) params.set("projectId", projectId);
    if (status) params.set("status", status);

    const query = params.toString();
    const path = query ? `/api/task-groups?${query}` : "/api/task-groups";

    const groups = await client.get(path);
    return JSON.stringify(groups, null, 2);
  },
};

export const addTaskToGroup: ToolDefinition = {
  name: "fennec_add_task_to_group",
  description:
    "Add an existing task to a task group. The task will share the group's branch and PR.",
  inputSchema: {
    groupId: z.string().describe("ID of the task group"),
    taskId: z.string().describe("ID of the task to add"),
  },
  async handler(args, client) {
    const { groupId, taskId } = args as {
      groupId: string;
      taskId: string;
    };

    const result = await client.post(`/api/task-groups/${groupId}/tasks`, { taskId });
    return JSON.stringify(result, null, 2);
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
