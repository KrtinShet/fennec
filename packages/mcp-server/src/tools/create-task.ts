import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

const taskSchema = z.object({
  title: z.string().describe("Task title"),
  description: z.string().optional().describe("Task description"),
  acceptanceCriteria: z.string().optional().describe("Acceptance criteria"),
  priority: z
    .enum(["low", "medium", "high", "critical"])
    .optional()
    .describe("Task priority"),
  dependencies: z
    .array(z.string())
    .optional()
    .describe("IDs of tasks this depends on"),
  sprintId: z.string().optional().describe("Sprint to assign task to"),
  type: z.string().optional().describe("Task type"),
});

export const createTaskTool = {
  name: "fennec_create_task",
  description:
    "Create one or more tasks in the current project. Pass a single task or an array of tasks.",
  inputSchema: z.object({
    tasks: z
      .union([taskSchema, z.array(taskSchema)])
      .describe("Single task or array of tasks to create"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: {
      tasks: z.infer<typeof taskSchema> | z.infer<typeof taskSchema>[];
    },
  ) => {
    if (!ctx.projectId)
      return "Error: No project context. Set FENNEC_PROJECT_ID.";
    const tasksArray = Array.isArray(input.tasks) ? input.tasks : [input.tasks];
    const results = [];
    for (const taskData of tasksArray) {
      const result = await client.createTask(ctx.projectId, {
        workspaceId: ctx.workspaceId,
        threadId: ctx.threadId,
        ...taskData,
      });
      results.push(result.data);
    }
    return JSON.stringify(results.length === 1 ? results[0] : results, null, 2);
  },
};
