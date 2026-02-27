import { Hono } from "hono";
import { scanProject } from "../scanner/index.js";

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

  return app;
}
