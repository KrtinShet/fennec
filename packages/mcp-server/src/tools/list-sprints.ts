import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const listSprintsTool = {
  name: "fennec_list_sprints",
  description:
    "List sprints for the current project, with optional status filter.",
  inputSchema: z.object({
    status: z
      .string()
      .optional()
      .describe("Filter by sprint status: planning, active, completed"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: { status?: string },
  ) => {
    if (!ctx.projectId)
      return "Error: No project context. Set FENNEC_PROJECT_ID.";
    const params: Record<string, string> = {};
    if (input.status) params.status = input.status;
    const result = await client.listSprints(
      ctx.projectId,
      Object.keys(params).length > 0 ? params : undefined,
    );
    return JSON.stringify(result.data, null, 2);
  },
};
