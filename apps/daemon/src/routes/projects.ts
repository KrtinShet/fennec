import { Hono } from "hono";

export interface ProjectStore {
  listProjects(): Promise<unknown[]>;
  getProject(id: string): Promise<unknown | null>;
  createProject(data: { name: string; path: string }): Promise<unknown>;
}

export function projectRoutes(store: ProjectStore): Hono {
  const app = new Hono();

  app.get("/api/projects", async (c) => {
    const projects = await store.listProjects();
    return c.json(projects);
  });

  app.get("/api/projects/:id", async (c) => {
    const project = await store.getProject(c.req.param("id"));
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }
    return c.json(project);
  });

  app.post("/api/projects", async (c) => {
    const body = await c.req.json<{ name: string; path: string }>();
    const project = await store.createProject(body);
    return c.json(project, 201);
  });

  return app;
}
