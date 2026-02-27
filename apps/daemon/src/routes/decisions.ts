import { Hono } from "hono";

export interface DecisionRecord {
  id: string;
  projectId: string;
  title: string;
  rationale: string | null;
  context: string | null;
  createdAt: string;
}

export interface DecisionStore {
  listDecisions(projectId?: string): Promise<DecisionRecord[]>;
  getDecision(id: string): Promise<DecisionRecord | null>;
  createDecision(
    data: Pick<DecisionRecord, "projectId" | "title"> &
      Partial<Pick<DecisionRecord, "rationale" | "context">>,
  ): Promise<DecisionRecord>;
}

export function decisionRoutes(
  store: DecisionStore,
  onDecisionCreated?: (decision: DecisionRecord) => void,
): Hono {
  const app = new Hono();

  app.get("/api/decisions", async (c) => {
    const projectId = c.req.query("projectId");
    const list = await store.listDecisions(projectId);
    return c.json(list);
  });

  app.get("/api/decisions/:id", async (c) => {
    const decision = await store.getDecision(c.req.param("id"));
    if (!decision) {
      return c.json({ error: "Decision not found" }, 404);
    }
    return c.json(decision);
  });

  app.post("/api/decisions", async (c) => {
    const body = await c.req.json<{
      projectId: string;
      title: string;
      rationale?: string;
      context?: string;
    }>();
    if (!body.projectId) {
      return c.json({ error: "projectId is required" }, 400);
    }
    if (!body.title) {
      return c.json({ error: "title is required" }, 400);
    }
    const decision = await store.createDecision(body);
    if (onDecisionCreated) {
      onDecisionCreated(decision);
    }
    return c.json(decision, 201);
  });

  return app;
}
