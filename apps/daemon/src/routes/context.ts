import { Hono } from "hono";

export function contextRoutes(): Hono {
  const app = new Hono();

  // Compile context for an agent session — not wired yet
  app.post("/api/context/compile", (c) => {
    return c.json(
      { error: "Context compiler not wired yet" },
      501,
    );
  });

  // Get project memories — not wired yet
  app.get("/api/context/memories/:projectId", (c) => {
    const projectId = c.req.param("projectId");
    return c.json(
      { error: "Context memories not wired yet", projectId },
      501,
    );
  });

  return app;
}
