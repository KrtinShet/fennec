import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const getContextTool = {
  name: "fennec_get_context",
  description:
    "Get the current Fennec context: workspace, project, thread, and active sprint information",
  inputSchema: z.object({}),
  handler: async (client: FennecAPIClient, ctx: FennecContext) => {
    const result: Record<string, unknown> = {};

    if (ctx.workspaceId) {
      try {
        const ws = await client.getWorkspace(ctx.workspaceId);
        result.workspace = ws.data;
      } catch {
        /* skip */
      }
    }

    if (ctx.projectId) {
      try {
        const proj = await client.getProject(ctx.projectId);
        result.project = proj.data;
      } catch {
        /* skip */
      }
    }

    if (ctx.threadId) {
      try {
        const thread = await client.getThread(ctx.threadId);
        result.thread = thread.data;
      } catch {
        /* skip */
      }
    }

    return JSON.stringify(result, null, 2);
  },
};
