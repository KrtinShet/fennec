import { Hono } from "hono";
import { z } from "zod";
import type { ImpactGraph } from "../services/impact-graph.js";

const analyzeSchema = z.object({
  changedFiles: z.array(z.string()).min(1, "changedFiles must be a non-empty array"),
});

export function impactGraphRoutes(impactGraph: ImpactGraph): Hono {
  const app = new Hono();

  // GET /api/impact-graph — full dependency graph for visualization
  app.get("/api/impact-graph", async (c) => {
    const graph = await impactGraph.buildGraph();
    return c.json(graph);
  });

  // GET /api/impact-graph/:projectId — dependencies for one project
  app.get("/api/impact-graph/:projectId", async (c) => {
    const projectId = c.req.param("projectId");
    const deps = await impactGraph.detectDependencies(projectId);
    return c.json({ projectId, dependencies: deps });
  });

  // POST /api/impact-graph/:projectId/analyze — analyze impact of changed files
  app.post("/api/impact-graph/:projectId/analyze", async (c) => {
    const projectId = c.req.param("projectId");
    const body = await c.req.json();
    const parsed = analyzeSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const analysis = await impactGraph.analyzeImpact(projectId, parsed.data.changedFiles);
    return c.json(analysis);
  });

  // POST /api/impact-graph/:projectId/detect — auto-detect dependencies
  app.post("/api/impact-graph/:projectId/detect", async (c) => {
    const projectId = c.req.param("projectId");
    const dependencies = await impactGraph.detectDependencies(projectId);
    return c.json({ projectId, dependencies });
  });

  return app;
}
