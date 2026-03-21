import { Hono } from "hono";
import { z } from "zod";
import type { AutonomyLearner } from "../services/autonomy-learner.js";
import type { AutonomyPatternStore } from "../stores/autonomy-pattern-store.js";

const checkSchema = z.object({
  filePaths: z.array(z.string()).min(1, "filePaths must be a non-empty array"),
  gateType: z.string().min(1, "gateType is required"),
});

export function autonomyRoutes(
  learner: AutonomyLearner,
  patternStore: AutonomyPatternStore,
): Hono {
  const app = new Hono();

  // GET /api/autonomy/:projectId/suggestions — get auto-approve suggestions
  app.get("/api/autonomy/:projectId/suggestions", async (c) => {
    const projectId = c.req.param("projectId");
    const suggestions = await learner.getSuggestions(projectId);
    return c.json(suggestions);
  });

  // GET /api/autonomy/:projectId/patterns — list learned patterns
  app.get("/api/autonomy/:projectId/patterns", async (c) => {
    const projectId = c.req.param("projectId");
    const patterns = await patternStore.list(projectId);
    return c.json({ projectId, patterns });
  });

  // POST /api/autonomy/:projectId/check — check if action should be auto-approved
  app.post("/api/autonomy/:projectId/check", async (c) => {
    const projectId = c.req.param("projectId");
    const body = await c.req.json();
    const parsed = checkSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const autoApprove = await learner.shouldAutoApprove(projectId, parsed.data);
    return c.json({ projectId, autoApprove, context: parsed.data });
  });

  // DELETE /api/autonomy/:projectId/patterns/:id — reset a pattern
  app.delete("/api/autonomy/:projectId/patterns/:id", async (c) => {
    const id = c.req.param("id");
    await patternStore.delete(id);
    return c.json({ deleted: true });
  });

  return app;
}
