import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const createSprintTool = {
  name: "fennec_create_sprint",
  description:
    "Create a sprint in the current project with a name, goal, and optional task IDs.",
  inputSchema: z.object({
    name: z.string().describe("Sprint name"),
    goal: z.string().describe("Sprint goal"),
    description: z.string().optional().describe("Sprint description"),
    taskIds: z
      .array(z.string())
      .optional()
      .describe("Task IDs to include in the sprint"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: {
      name: string;
      goal: string;
      description?: string;
      taskIds?: string[];
    },
  ) => {
    if (!ctx.projectId)
      return "Error: No project context. Set FENNEC_PROJECT_ID.";
    const result = await client.createSprint(ctx.projectId, {
      name: input.name,
      goal: input.goal,
      description: input.description,
      taskIds: input.taskIds ?? [],
    });
    return JSON.stringify(result.data, null, 2);
  },
};
