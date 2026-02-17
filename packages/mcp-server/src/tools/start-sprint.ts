import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const startSprintTool = {
  name: "fennec_start_sprint",
  description:
    "Start a sprint, queuing its root tasks (those with no unmet dependencies).",
  inputSchema: z.object({
    sprintId: z.string().describe("ID of the sprint to start"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: { sprintId: string },
  ) => {
    if (!ctx.projectId)
      return "Error: No project context. Set FENNEC_PROJECT_ID.";
    const result = await client.startSprint(ctx.projectId, input.sprintId);
    return JSON.stringify(result.data, null, 2);
  },
};
