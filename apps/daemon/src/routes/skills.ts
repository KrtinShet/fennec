/**
 * Skill routes — CRUD for skills, invocation history, matching, and filesystem sync.
 *
 * Endpoints:
 *   GET    /api/skills              — list (query: projectId, tags, scope)
 *   GET    /api/skills/:id          — get
 *   POST   /api/skills              — create
 *   PATCH  /api/skills/:id          — update
 *   DELETE /api/skills/:id          — delete
 *   GET    /api/skills/:id/invocations — list invocations
 *   POST   /api/skills/match        — match skills for a task description
 *   POST   /api/skills/sync         — sync from filesystem
 */

import { Hono } from "hono";
import type { DrizzleSkillStore } from "../stores/skill-store.js";
import type { SkillRegistry } from "../services/skill-registry.js";

export function skillRoutes(deps: {
  skillStore: DrizzleSkillStore;
  skillRegistry: SkillRegistry;
}): Hono {
  const { skillStore, skillRegistry } = deps;
  const app = new Hono();

  // GET /api/skills
  app.get("/api/skills", async (c) => {
    try {
      const projectId = c.req.query("projectId");
      const tagsParam = c.req.query("tags");
      const scope = c.req.query("scope");

      const tags = tagsParam ? tagsParam.split(",").map((t) => t.trim()) : undefined;

      const list = await skillStore.list({ projectId, tags, scope });
      return c.json(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to list skills";
      return c.json({ error: msg }, 500);
    }
  });

  // GET /api/skills/:id
  app.get("/api/skills/:id", async (c) => {
    try {
      const skill = await skillStore.get(c.req.param("id"));
      if (!skill) {
        return c.json({ error: "Skill not found" }, 404);
      }
      return c.json(skill);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get skill";
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/skills
  app.post("/api/skills", async (c) => {
    try {
      const body = await c.req.json<{
        name: string;
        projectId?: string;
        description?: string;
        tags?: string[];
        content: string;
        scope?: string;
        autoInvocable?: boolean;
        userInvocable?: boolean;
        fileConstraints?: string[];
        verificationCommands?: string[];
        composedWith?: string[];
        source?: string;
      }>();

      if (!body.name) {
        return c.json({ error: "name is required" }, 400);
      }
      if (!body.content) {
        return c.json({ error: "content is required" }, 400);
      }

      const validScopes = new Set(["workflow", "expertise", "hybrid"]);
      if (body.scope && !validScopes.has(body.scope)) {
        return c.json({ error: "scope must be one of: workflow, expertise, hybrid" }, 400);
      }

      const skill = await skillStore.create({
        name: body.name,
        projectId: body.projectId ?? null,
        description: body.description ?? null,
        tags: body.tags ?? [],
        content: body.content,
        scope: (body.scope as "workflow" | "expertise" | "hybrid") ?? "hybrid",
        autoInvocable: body.autoInvocable ?? true,
        userInvocable: body.userInvocable ?? true,
        fileConstraints: body.fileConstraints ?? [],
        verificationCommands: body.verificationCommands ?? [],
        composedWith: body.composedWith ?? [],
        source: body.source ?? null,
      });

      return c.json(skill, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create skill";
      return c.json({ error: msg }, 500);
    }
  });

  // PATCH /api/skills/:id
  app.patch("/api/skills/:id", async (c) => {
    try {
      const body = await c.req.json<Record<string, unknown>>();
      const id = c.req.param("id");

      const skill = await skillStore.update(id, body);
      if (!skill) {
        return c.json({ error: "Skill not found" }, 404);
      }
      return c.json(skill);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update skill";
      return c.json({ error: msg }, 500);
    }
  });

  // DELETE /api/skills/:id
  app.delete("/api/skills/:id", async (c) => {
    try {
      const id = c.req.param("id");
      const existing = await skillStore.get(id);
      if (!existing) {
        return c.json({ error: "Skill not found" }, 404);
      }
      await skillStore.delete(id);
      return c.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete skill";
      return c.json({ error: msg }, 500);
    }
  });

  // GET /api/skills/:id/invocations
  app.get("/api/skills/:id/invocations", async (c) => {
    try {
      const id = c.req.param("id");
      const existing = await skillStore.get(id);
      if (!existing) {
        return c.json({ error: "Skill not found" }, 404);
      }
      const invocations = await skillStore.getInvocations(id);
      return c.json(invocations);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get invocations";
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/skills/match
  app.post("/api/skills/match", async (c) => {
    try {
      const body = await c.req.json<{
        description: string;
        projectId?: string;
      }>();

      if (!body.description) {
        return c.json({ error: "description is required" }, 400);
      }

      const matched = await skillRegistry.matchForTask(
        body.description,
        body.projectId,
      );
      return c.json(matched);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to match skills";
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/skills/sync
  app.post("/api/skills/sync", async (c) => {
    try {
      const body = await c.req.json<{
        projectId: string;
        projectPath: string;
      }>();

      if (!body.projectId) {
        return c.json({ error: "projectId is required" }, 400);
      }
      if (!body.projectPath) {
        return c.json({ error: "projectPath is required" }, 400);
      }

      const synced = await skillRegistry.syncFromFilesystem(
        body.projectId,
        body.projectPath,
      );
      return c.json({ synced });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to sync skills";
      return c.json({ error: msg }, 500);
    }
  });

  return app;
}
