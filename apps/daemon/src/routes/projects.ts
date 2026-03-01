import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { scanProject } from "../scanner/index.js";
import type { TaskDecomposer } from "../services/task-decomposer.js";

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
  updateProject(id: string, data: { name?: string; description?: string | null; config?: Record<string, unknown> }): Promise<unknown | null>;
  updateProjectConfig(id: string, config: Record<string, unknown>): Promise<unknown | null>;
}

const createProjectSchema = z.object({
  name: z.string().min(1, "name is required"),
  path: z.string().min(1, "path is required"),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

const decomposeSchema = z.object({
  intent: z.string().min(1, "intent is required"),
  strategy: z.enum(["parallel", "sequential", "auto"]).optional(),
  proposalId: z.string().uuid().optional(),
});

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
    const body = await c.req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const project = await store.createProject(parsed.data);
    return c.json(project, 201);
  });

  app.patch("/api/projects/:id", async (c) => {
    const id = c.req.param("id");
    const project = await store.getProject(id);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const body = await c.req.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const data = parsed.data;

    // Merge config with existing config if provided
    const updatePayload: { name?: string; description?: string | null; config?: Record<string, unknown> } = {};
    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.description !== undefined) updatePayload.description = data.description;
    if (data.config !== undefined) {
      updatePayload.config = { ...(project.config ?? {}), ...data.config };
    }

    const updated = await store.updateProject(id, updatePayload);
    return c.json(updated);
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
    // POST /api/projects/:id/decompose — start async decomposition, returns planId immediately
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
        const session = await decomposer.startDecompose({
          projectId,
          intent: parsed.data.intent,
          strategy: parsed.data.strategy,
          proposalId: parsed.data.proposalId,
        });

        return c.json({ planId: session.planId, status: "running" }, 202);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Decomposition failed to start";
        return c.json({ error: msg }, 500);
      }
    });

    // GET /api/projects/:id/decompose/:planId/stream — SSE stream of agent exploration output
    app.get("/api/projects/:id/decompose/:planId/stream", async (c) => {
      const planId = c.req.param("planId");

      // If plan already completed, return it directly
      const cachedPlan = decomposer.getPlan(planId);
      if (cachedPlan) {
        return streamSSE(c, async (stream) => {
          await stream.writeSSE({ event: "done", data: JSON.stringify({ planId, plan: cachedPlan }) });
        });
      }

      const session = decomposer.getSession(planId);
      if (!session) {
        return c.json({ error: "Decomposition session not found" }, 404);
      }

      const emitter = session.emitter;

      return streamSSE(c, async (stream) => {
        let closed = false;

        // Send initial status
        void stream.writeSSE({
          event: "stage",
          data: JSON.stringify({ stage: "running", intent: session.intent }),
        });

        await new Promise<void>((resolve) => {
          const onOutput = (msg: unknown) => {
            if (closed) return;
            void stream.writeSSE({ event: "agent_output", data: JSON.stringify(msg) });
          };

          const onStage = (stage: unknown) => {
            if (closed) return;
            void stream.writeSSE({ event: "stage", data: JSON.stringify(stage) });
          };

          const onDone = (result: unknown) => {
            if (closed) return;
            closed = true;
            // Await the write before closing — otherwise the done event
            // may not flush before the stream is closed.
            void stream.writeSSE({ event: "done", data: JSON.stringify(result) }).then(() => {
              cleanup();
              resolve();
            });
          };

          const onError = (error: unknown) => {
            if (closed) return;
            closed = true;
            void stream.writeSSE({ event: "error", data: JSON.stringify(error) }).then(() => {
              cleanup();
              resolve();
            });
          };

          function cleanup() {
            emitter.off("output", onOutput);
            emitter.off("stage", onStage);
            emitter.off("done", onDone);
            emitter.off("fail", onError);
          }

          emitter.on("output", onOutput);
          emitter.on("stage", onStage);
          emitter.on("done", onDone);
          emitter.on("fail", onError);

          stream.onAbort(() => {
            closed = true;
            cleanup();
            resolve();
          });
        });
      });
    });

    // GET /api/projects/:id/decompose/:planId — get plan status or completed plan
    app.get("/api/projects/:id/decompose/:planId", (c) => {
      const planId = c.req.param("planId");

      const plan = decomposer.getPlan(planId);
      if (plan) {
        return c.json({ planId, status: "completed", plan });
      }

      const session = decomposer.getSession(planId);
      if (session) {
        return c.json({ planId, status: "running", intent: session.intent });
      }

      return c.json({ error: "Plan not found or expired" }, 404);
    });

    // POST /api/projects/:id/decompose/:planId/approve — materialize completed plan
    app.post("/api/projects/:id/decompose/:planId/approve", async (c) => {
      const planId = c.req.param("planId");

      const plan = decomposer.getPlan(planId);
      if (!plan) {
        // Check if still running
        const session = decomposer.getSession(planId);
        if (session) {
          return c.json({ error: "Decomposition is still in progress" }, 409);
        }
        return c.json({ error: "Plan not found or expired" }, 404);
      }

      try {
        const result = await decomposer.approve(plan);
        return c.json(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Approval failed";
        return c.json({ error: msg }, 500);
      }
    });
  }

  return app;
}
