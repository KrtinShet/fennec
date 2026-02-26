import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const searchKnowledge: ToolDefinition = {
  name: "fennec_search_knowledge",
  description:
    "Search across indexed knowledge entries (decisions, conversations, code changes, tasks, documents) using text search. Returns ranked results with content and metadata.",
  inputSchema: {
    query: z.string().describe("Search query text"),
    projectId: z.string().optional().describe("Filter results to a specific project ID"),
    limit: z.number().optional().describe("Maximum number of results to return (default 10)"),
  },
  async handler(args, client) {
    const { query, projectId, limit } = args as {
      query: string;
      projectId?: string;
      limit?: number;
    };

    const params = new URLSearchParams();
    params.set("q", query);
    if (projectId) params.set("projectId", projectId);
    if (limit !== undefined) params.set("limit", String(limit));

    const results = await client.get(`/api/knowledge/search?${params.toString()}`);
    return JSON.stringify(results, null, 2);
  },
};

export const logDecision: ToolDefinition = {
  name: "fennec_log_decision",
  description:
    "Log an architectural or design decision for a project. Records the title, rationale, and context for future reference.",
  inputSchema: {
    projectId: z.string().describe("Project ID to associate the decision with"),
    title: z.string().describe("Short title describing the decision"),
    rationale: z.string().optional().describe("Explanation of why this decision was made"),
    context: z
      .string()
      .optional()
      .describe("Additional context such as alternatives considered, trade-offs, or tags"),
  },
  async handler(args, client) {
    const { projectId, title, rationale, context } = args as {
      projectId: string;
      title: string;
      rationale?: string;
      context?: string;
    };

    const body: Record<string, unknown> = { projectId, title };
    if (rationale !== undefined) body.rationale = rationale;
    if (context !== undefined) body.context = context;

    const decision = await client.post("/api/decisions", body);
    return JSON.stringify(decision, null, 2);
  },
};

export const getDecisions: ToolDefinition = {
  name: "fennec_get_decisions",
  description:
    "List logged decisions. Optionally filter by project ID to see decisions for a specific project.",
  inputSchema: {
    projectId: z.string().optional().describe("Filter decisions by project ID"),
  },
  async handler(args, client) {
    const { projectId } = args as { projectId?: string };

    const params = new URLSearchParams();
    if (projectId) params.set("projectId", projectId);

    const query = params.toString();
    const path = query ? `/api/decisions?${query}` : "/api/decisions";

    const decisions = await client.get(path);
    return JSON.stringify(decisions, null, 2);
  },
};
