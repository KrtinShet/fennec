import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const createTask: ToolDefinition = {
  name: "fennec_create_task",
  description:
    "Create a new task in a Fennec project. Requires a projectId and title. Optionally set description and priority.",
  inputSchema: {
    projectId: z.string().describe("ID of the project to create the task in"),
    title: z.string().describe("Task title"),
    description: z.string().optional().describe("Task description"),
    priority: z
      .enum(["low", "medium", "high"])
      .optional()
      .describe("Task priority (low, medium, high)"),
    groupId: z
      .string()
      .optional()
      .describe("Optional task group ID to add this task to (tasks in a group share one PR)"),
  },
  async handler(args, client) {
    const { projectId, title, description, priority, groupId } = args as {
      projectId: string;
      title: string;
      description?: string;
      priority?: string;
      groupId?: string;
    };

    // Validate project exists
    try {
      await client.get(`/api/projects/${projectId}`);
    } catch {
      return JSON.stringify({ error: `Project '${projectId}' not found` });
    }

    const body: Record<string, unknown> = { projectId, title };
    if (description !== undefined) body.description = description;
    if (priority !== undefined) body.priority = priority;
    if (groupId !== undefined) body.groupId = groupId;

    const task = await client.post("/api/tasks", body);
    return JSON.stringify(task, null, 2);
  },
};

export const listTasks: ToolDefinition = {
  name: "fennec_list_tasks",
  description:
    "List tasks in Fennec. Optionally filter by projectId, status, or priority.",
  inputSchema: {
    projectId: z.string().optional().describe("Filter by project ID"),
    status: z.enum(["open", "assigned", "in_progress", "review", "done", "closed"]).optional().describe("Filter by status (open, assigned, in_progress, review, done, closed)"),
    priority: z
      .enum(["low", "medium", "high"])
      .optional()
      .describe("Filter by priority"),
  },
  async handler(args, client) {
    const { projectId, status, priority } = args as {
      projectId?: string;
      status?: string;
      priority?: string;
    };

    const params = new URLSearchParams();
    if (projectId) params.set("projectId", projectId);
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);

    const query = params.toString();
    const path = query ? `/api/tasks?${query}` : "/api/tasks";

    const tasks = await client.get(path);
    return JSON.stringify(tasks, null, 2);
  },
};

export const updateTask: ToolDefinition = {
  name: "fennec_update_task",
  description:
    "Update an existing task. Can change status, description, priority, or acceptance criteria.",
  inputSchema: {
    taskId: z.string().describe("ID of the task to update"),
    status: z.enum(["open", "assigned", "in_progress", "review", "done", "closed"]).optional().describe("New status (open, assigned, in_progress, review, done, closed)"),
    description: z.string().optional().describe("New description"),
    priority: z
      .enum(["low", "medium", "high"])
      .optional()
      .describe("New priority"),
    acceptanceCriteria: z
      .string()
      .optional()
      .describe("New acceptance criteria"),
  },
  async handler(args, client) {
    const { taskId, status, description, priority, acceptanceCriteria } =
      args as {
        taskId: string;
        status?: string;
        description?: string;
        priority?: string;
        acceptanceCriteria?: string;
      };

    const body: Record<string, unknown> = {};
    if (status !== undefined) body.status = status;
    if (description !== undefined) body.description = description;
    if (priority !== undefined) body.priority = priority;
    if (acceptanceCriteria !== undefined)
      body.acceptanceCriteria = acceptanceCriteria;

    if (Object.keys(body).length === 0) {
      return JSON.stringify({ error: "No fields to update" });
    }

    const task = await client.patch(`/api/tasks/${taskId}`, body);
    return JSON.stringify(task, null, 2);
  },
};

export const getDependencies: ToolDefinition = {
  name: "fennec_get_dependencies",
  description:
    "Get dependency information for a task, including tasks it depends on and tasks that depend on it.",
  inputSchema: {
    taskId: z.string().describe("ID of the task to get dependencies for"),
  },
  async handler(args, client) {
    const { taskId } = args as { taskId: string };

    const deps = await client.get(`/api/tasks/${taskId}/dependencies`);
    return JSON.stringify(deps, null, 2);
  },
};
