import { Hono } from "hono";

export interface ProposalStore {
  list(filter?: { projectId?: string; status?: string }): Promise<unknown[]>;
  get(id: string): Promise<unknown | null>;
  create(data: { projectId: string; title: string; ideaId?: string; description?: string }): Promise<unknown>;
  update(id: string, data: Record<string, unknown>): Promise<unknown | null>;
  submit(id: string): Promise<unknown | null>;
  approve(id: string, reviewNote?: string): Promise<unknown | null>;
  reject(id: string, reviewNote: string): Promise<unknown | null>;
}

export function proposalRoutes(store: ProposalStore): Hono {
  const app = new Hono();

  app.get("/api/proposals", async (c) => {
    const projectId = c.req.query("projectId");
    const status = c.req.query("status");
    const proposals = await store.list({ projectId, status });
    return c.json(proposals);
  });

  app.get("/api/proposals/:id", async (c) => {
    const proposal = await store.get(c.req.param("id"));
    if (!proposal) {
      return c.json({ error: "Proposal not found" }, 404);
    }
    return c.json(proposal);
  });

  app.post("/api/proposals", async (c) => {
    const body = await c.req.json<{
      projectId: string;
      title: string;
      ideaId?: string;
      description?: string;
    }>();
    if (!body.projectId) {
      return c.json({ error: "projectId is required" }, 400);
    }
    if (!body.title) {
      return c.json({ error: "title is required" }, 400);
    }
    const proposal = await store.create(body);
    return c.json(proposal, 201);
  });

  app.patch("/api/proposals/:id", async (c) => {
    const body = await c.req.json<Record<string, unknown>>();
    const proposal = await store.update(c.req.param("id"), body);
    if (!proposal) {
      return c.json({ error: "Proposal not found" }, 404);
    }
    return c.json(proposal);
  });

  app.post("/api/proposals/:id/submit", async (c) => {
    const proposal = await store.submit(c.req.param("id"));
    if (!proposal) {
      return c.json({ error: "Proposal not found" }, 404);
    }
    return c.json(proposal);
  });

  app.post("/api/proposals/:id/approve", async (c) => {
    const body = await c.req.json<{ reviewNote?: string }>().catch((): { reviewNote?: string } => ({}));
    const proposal = await store.approve(c.req.param("id"), body.reviewNote);
    if (!proposal) {
      return c.json({ error: "Proposal not found" }, 404);
    }
    return c.json(proposal);
  });

  app.post("/api/proposals/:id/reject", async (c) => {
    const body = await c.req.json<{ reviewNote: string }>();
    if (!body.reviewNote) {
      return c.json({ error: "reviewNote is required" }, 400);
    }
    const proposal = await store.reject(c.req.param("id"), body.reviewNote);
    if (!proposal) {
      return c.json({ error: "Proposal not found" }, 404);
    }
    return c.json(proposal);
  });

  return app;
}
