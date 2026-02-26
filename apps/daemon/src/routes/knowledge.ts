import { Hono } from "hono";

export interface KnowledgeSearchResult {
  id: string;
  projectId: string;
  type: string;
  content: string;
  metadata: Record<string, unknown>;
  score?: number;
  createdAt: string;
}

export interface KnowledgeSearchStore {
  search(query: string, projectId?: string, limit?: number): Promise<KnowledgeSearchResult[]>;
}

export function knowledgeRoutes(store: KnowledgeSearchStore): Hono {
  const app = new Hono();

  app.get("/api/knowledge/search", async (c) => {
    const query = c.req.query("q");
    if (!query) {
      return c.json({ error: "q query parameter is required" }, 400);
    }
    const projectId = c.req.query("projectId");
    const limitStr = c.req.query("limit");
    const limit = limitStr ? parseInt(limitStr, 10) : undefined;

    const results = await store.search(query, projectId, limit);
    return c.json(results);
  });

  return app;
}
