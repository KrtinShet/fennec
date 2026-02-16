import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const listTasksTool = {
  name: "fennec_list_tasks",
  description:
    "List tasks for the current project, with optional filters by status, sprint, or thread",
  inputSchema: z.object({
    status: z
      .string()
      .optional()
      .describe(
        "Filter by status: pending, queued, running, completed, failed",
      ),
    sprintId: z.string().optional().describe("Filter by sprint ID"),
    threadId: z.string().optional().describe("Filter by thread ID"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: { status?: string; sprintId?: string; threadId?: string },
  ) => {
    if (!ctx.projectId)
      return "Error: No project context. Set FENNEC_PROJECT_ID.";
    const params: Record<string, string> = {};
    if (input.status) params.status = input.status;
    if (input.sprintId) params.sprintId = input.sprintId;
    if (input.threadId) params.threadId = input.threadId;
    const result = await client.listTasks(
      ctx.projectId,
      Object.keys(params).length > 0 ? params : undefined,
    );
    return JSON.stringify(result.data, null, 2);
  },
};
