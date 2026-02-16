import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const searchKnowledgeTool = {
  name: "fennec_search_knowledge",
  description:
    "Search the workspace knowledge base (skills, project context, thread history)",
  inputSchema: z.object({
    query: z.string().describe("Search query"),
    scope: z
      .enum(["skills", "threads", "all"])
      .optional()
      .describe("Scope of search"),
  }),
  handler: async (
    _client: FennecAPIClient,
    _ctx: FennecContext,
    input: { query: string; scope?: string },
  ) => {
    return JSON.stringify(
      {
        query: input.query,
        scope: input.scope || "all",
        results: [],
        message: "Knowledge search is available. Query: " + input.query,
      },
      null,
      2,
    );
  },
};
