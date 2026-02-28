import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { scanProject } from "../scanner/index.js";
import type { TaskDecomposer, DecompositionPlan } from "../services/task-decomposer.js";

export interface ProjectRecord {
  id: string;
  name: string;
  repoPath: string;
  description: string | null;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectStore {
  listProjects(): Promise<unknown[]>;
  getProject(id: string): Promise<ProjectRecord | null>;
  createProject(data: { name: string; path: string }): Promise<unknown>;
  updateProjectConfig(id: string, config: Record<string, unknown>): Promise<unknown | null>;
}

const decomposeSchema = z.object({
  intent: z.string().min(1, "intent is required"),
  strategy: z.enum(["parallel", "sequential", "auto"]).optional(),
});

// In-memory plan cache with TTL
const PLAN_TTL_MS = 10 * 60 * 1000; // 10 minutes
const planCache = new Map<string, { plan: DecompositionPlan; expiresAt: number }>();

function cleanExpiredPlans(): void {
  const now = Date.now();
  for (const [key, entry] of planCache) {
    if (entry.expiresAt < now) planCache.delete(key);
  }
}

export function projectRoutes(store: ProjectStore, decomposer?: TaskDecomposer): Hono {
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

  app.post("/api/projects/:id/scan", async (c) => {
    const project = await store.getProject(c.req.param("id"));
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const scanResult = await scanProject(project.repoPath);

    // Extract useful config from scan results
    const derivedConfig: Record<string, unknown> = {};
    if (scanResult.packageManager) {
      derivedConfig["packageManager"] = scanResult.packageManager;
    }
    if (scanResult.typescript) {
      derivedConfig["language"] = "typescript";
    }
    if (scanResult.testFramework && scanResult.packageManager) {
      derivedConfig["testCommand"] = `${scanResult.packageManager} test`;
    }
    if (scanResult.packageManager) {
      if (scanResult.buildTools.includes("turbo")) {
        derivedConfig["buildCommand"] = `${scanResult.packageManager} exec turbo run build`;
      } else if (scanResult.buildTools.includes("tsc") || scanResult.buildTools.includes("vite")) {
        derivedConfig["buildCommand"] = `${scanResult.packageManager} run build`;
      }
    }
    if (scanResult.gitRemote) {
      derivedConfig["githubOwner"] = scanResult.gitRemote.owner;
      derivedConfig["githubRepo"] = scanResult.gitRemote.repo;
    }

    // Merge: explicit config > derived config > scan result
    const updatedConfig = {
      ...derivedConfig,
      ...(project.config ?? {}),
      scanResult,
    };
    const updated = await store.updateProjectConfig(project.id, updatedConfig);

    return c.json({ scanResult, project: updated });
  });

  // --- Decomposition endpoints (require TaskDecomposer) ---

  if (decomposer) {
    // POST /api/projects/:id/decompose — spawn agent to decompose intent into tasks
    app.post("/api/projects/:id/decompose", async (c) => {
      const projectId = c.req.param("id");
      const project = await store.getProject(projectId);
      if (!project) {
        return c.json({ error: "Project not found" }, 404);
      }

      const body = await c.req.json();
      const parsed = decomposeSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
      }

      try {
        const plan = await decomposer.decompose({
          projectId,
          intent: parsed.data.intent,
          strategy: parsed.data.strategy,
        });

        // Cache plan with TTL
        cleanExpiredPlans();
        const planId = randomUUID();
        planCache.set(planId, { plan, expiresAt: Date.now() + PLAN_TTL_MS });

        return c.json({ planId, plan });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Decomposition failed";
        return c.json({ error: msg }, 500);
      }
    });

    // POST /api/projects/:id/decompose/:planId/approve — materialize cached plan
    app.post("/api/projects/:id/decompose/:planId/approve", async (c) => {
      const planId = c.req.param("planId");

      cleanExpiredPlans();
      const cached = planCache.get(planId);
      if (!cached) {
        return c.json({ error: "Plan not found or expired" }, 404);
      }

      try {
        const result = await decomposer.approve(cached.plan);
        planCache.delete(planId);
        return c.json(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Approval failed";
        return c.json({ error: msg }, 500);
      }
    });
  }

  return app;
}
