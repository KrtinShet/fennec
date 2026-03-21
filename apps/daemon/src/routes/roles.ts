import { Hono } from "hono";
import {
  getAllRoles,
  getRole,
  isValidRole,
  classifyTask,
  routeTask,
} from "@fennec/roles";
import type { RoleName, TaskInput } from "@fennec/roles";

export function roleRoutes(): Hono {
  const app = new Hono();

  // List all role definitions
  app.get("/api/roles", (c) => {
    const roles = getAllRoles();
    return c.json(roles);
  });

  // Get a single role by name
  app.get("/api/roles/:name", (c) => {
    const name = c.req.param("name");
    if (!isValidRole(name)) {
      return c.json({ error: `Unknown role: ${name}` }, 404);
    }
    const role = getRole(name as RoleName);
    return c.json(role);
  });

  // Classify a task's complexity
  app.post("/api/roles/classify", async (c) => {
    const body = await c.req.json<TaskInput>();

    if (!body.title || typeof body.title !== "string") {
      return c.json({ error: "title is required" }, 400);
    }

    const classification = classifyTask(body);
    return c.json(classification);
  });

  // Classify + route a task to a role sequence
  app.post("/api/roles/route", async (c) => {
    const body = await c.req.json<TaskInput>();

    if (!body.title || typeof body.title !== "string") {
      return c.json({ error: "title is required" }, 400);
    }

    const classification = classifyTask(body);
    const sequence = routeTask(classification);

    return c.json({ classification, sequence });
  });

  return app;
}
