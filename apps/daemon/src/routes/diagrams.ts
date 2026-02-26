import { Hono } from "hono";

export interface DiagramRecord {
  id: string;
  projectId: string;
  title: string;
  type: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiagramStore {
  listDiagrams(projectId?: string): Promise<DiagramRecord[]>;
  getDiagram(id: string): Promise<DiagramRecord | null>;
  createDiagram(data: Omit<DiagramRecord, "id" | "createdAt" | "updatedAt">): Promise<DiagramRecord>;
  updateDiagram(id: string, data: Partial<Pick<DiagramRecord, "title" | "type" | "content">>): Promise<DiagramRecord | null>;
  deleteDiagram(id: string): Promise<boolean>;
}

export function diagramRoutes(store: DiagramStore): Hono {
  const app = new Hono();

  app.get("/api/diagrams", async (c) => {
    const projectId = c.req.query("projectId");
    const diagrams = await store.listDiagrams(projectId);
    return c.json(diagrams);
  });

  app.get("/api/diagrams/:id", async (c) => {
    const diagram = await store.getDiagram(c.req.param("id"));
    if (!diagram) {
      return c.json({ error: "Diagram not found" }, 404);
    }
    return c.json(diagram);
  });

  app.post("/api/diagrams", async (c) => {
    const body = await c.req.json<{
      projectId: string;
      title: string;
      type: string;
      content: string;
    }>();
    if (!body.projectId) {
      return c.json({ error: "projectId is required" }, 400);
    }
    if (!body.title || !body.type || !body.content) {
      return c.json({ error: "title, type, and content are required" }, 400);
    }
    const diagram = await store.createDiagram(body);
    return c.json(diagram, 201);
  });

  app.patch("/api/diagrams/:id", async (c) => {
    const body = await c.req.json<Partial<Pick<DiagramRecord, "title" | "type" | "content">>>();
    const diagram = await store.updateDiagram(c.req.param("id"), body);
    if (!diagram) {
      return c.json({ error: "Diagram not found" }, 404);
    }
    return c.json(diagram);
  });

  app.delete("/api/diagrams/:id", async (c) => {
    const deleted = await store.deleteDiagram(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "Diagram not found" }, 404);
    }
    return c.json({ ok: true });
  });

  return app;
}
