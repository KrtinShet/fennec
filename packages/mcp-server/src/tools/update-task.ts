import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

const updateSchema = z.object({
  taskId: z.string().describe("Task ID to update"),
  status: z.string().optional().describe("New status"),
  priority: z.string().optional().describe("New priority"),
  title: z.string().optional().describe("New title"),
  description: z.string().optional().describe("New description"),
  output: z.string().optional().describe("Task output/result"),
});

export const updateTaskTool = {
  name: "fennec_update_task",
  description:
    "Update one or more tasks. Pass a single update or an array of updates.",
  inputSchema: z.object({
    updates: z
      .union([updateSchema, z.array(updateSchema)])
      .describe("Single update or array of updates"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: {
      updates: z.infer<typeof updateSchema> | z.infer<typeof updateSchema>[];
    },
  ) => {
    if (!ctx.projectId)
      return "Error: No project context. Set FENNEC_PROJECT_ID.";
    const updatesArray = Array.isArray(input.updates)
      ? input.updates
      : [input.updates];
    const results = [];
    for (const update of updatesArray) {
      const { taskId, ...data } = update;
      const result = await client.updateTask(ctx.projectId, taskId, data);
      results.push(result.data);
    }
    return JSON.stringify(results.length === 1 ? results[0] : results, null, 2);
  },
};
