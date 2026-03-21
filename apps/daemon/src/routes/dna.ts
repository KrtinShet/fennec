import { Hono } from "hono";
import { z } from "zod";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { scanProject, type ScanResult } from "../scanner/index.js";
import type { ProjectStore, ProjectRecord } from "./projects.js";
import type {
  DNAStore,
  ProjectDNARecord,
  DNADecisionRecord,
  UpsertDNAInput,
} from "../stores/dna-store.js";

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const upsertDNASchema = z.object({
  name: z.string().min(1, "name is required"),
  description: z.string().nullable().optional(),
  stack: z.array(z.string()).optional(),
  packageManager: z.string().nullable().optional(),
  testFramework: z.string().nullable().optional(),
  buildTool: z.string().nullable().optional(),
  language: z.string().nullable().optional(),
  monorepo: z.boolean().optional(),
  conventions: z.record(z.string(), z.unknown()).optional(),
  status: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.string().min(1, "status is required"),
});

const addDecisionSchema = z.object({
  title: z.string().min(1, "title is required"),
  rationale: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  pinned: z.boolean().optional(),
});

const updateDecisionSchema = z.object({
  title: z.string().min(1).optional(),
  rationale: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  pinned: z.boolean().optional(),
});

const pinDecisionSchema = z.object({
  pinned: z.boolean({ error: "pinned is required" }),
});

// ---------------------------------------------------------------------------
// AutoDevContext shape — lightweight subset for context endpoints
// ---------------------------------------------------------------------------

interface AutoDevContext {
  projectId: string;
  projectName: string;
  repoPath: string;
  dna: ProjectDNARecord | null;
  decisions: DNADecisionRecord[];
  tasks: unknown[];
  generatedAt: string;
}

// ---------------------------------------------------------------------------
// Task store interface (minimal — only what context endpoints need)
// ---------------------------------------------------------------------------

export interface TaskStoreForDNA {
  listTasks(filter?: { projectId?: string }): Promise<unknown[]>;
}

// ---------------------------------------------------------------------------
// DNA generation heuristics
// ---------------------------------------------------------------------------

async function readPackageJson(repoPath: string): Promise<Record<string, unknown> | null> {
  try {
    const raw = await readFile(join(repoPath, "package.json"), "utf-8");
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function buildDNAFromScan(
  projectId: string,
  projectName: string,
  scan: ScanResult,
  pkg: Record<string, unknown> | null,
): UpsertDNAInput {
  const stack: string[] = [...scan.frameworks];

  if (scan.typescript) {
    stack.push("typescript");
  }
  if (scan.monorepo) {
    stack.push("monorepo");
  }

  const conventions: Record<string, unknown> = {};
  if (scan.linters.length > 0) {
    conventions["linters"] = scan.linters;
  }
  if (scan.claudeMdContent) {
    conventions["claudeMd"] = true;
  }
  if (pkg) {
    const scripts = pkg["scripts"];
    if (scripts && typeof scripts === "object") {
      conventions["scripts"] = Object.keys(scripts as Record<string, unknown>);
    }
  }

  return {
    projectId,
    name: projectName,
    description: pkg ? (pkg["description"] as string | undefined) ?? null : null,
    stack,
    packageManager: scan.packageManager ?? null,
    testFramework: scan.testFramework ?? null,
    buildTool: scan.buildTools[0] ?? null,
    language: scan.typescript ? "typescript" : null,
    monorepo: !!scan.monorepo,
    conventions,
    status: "active",
  };
}

// ---------------------------------------------------------------------------
// Route factory
// ---------------------------------------------------------------------------

export function dnaRoutes(
  dnaStore: DNAStore,
  projectStore: ProjectStore,
  taskStore?: TaskStoreForDNA,
): Hono {
  const app = new Hono();

  // ---- helpers ----

  async function requireProject(projectId: string): Promise<ProjectRecord | null> {
    return projectStore.getProject(projectId);
  }

  async function requireDNA(projectId: string): Promise<ProjectDNARecord | null> {
    return dnaStore.get(projectId);
  }

  // -------------------------------------------------------------------------
  // DNA CRUD
  // -------------------------------------------------------------------------

  // GET /api/projects/:projectId/dna
  app.get("/api/projects/:projectId/dna", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }
    const dna = await requireDNA(projectId);
    if (!dna) {
      return c.json({ error: "DNA not found for project" }, 404);
    }
    return c.json(dna);
  });

  // POST /api/projects/:projectId/dna
  app.post("/api/projects/:projectId/dna", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const body = await c.req.json();
    const parsed = upsertDNASchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const input: UpsertDNAInput = { projectId, ...parsed.data };
    const dna = await dnaStore.upsert(input);
    return c.json(dna, 201);
  });

  // DELETE /api/projects/:projectId/dna
  app.delete("/api/projects/:projectId/dna", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const deleted = await dnaStore.delete(projectId);
    if (!deleted) {
      return c.json({ error: "DNA not found for project" }, 404);
    }
    return c.json({ deleted: true });
  });

  // PATCH /api/projects/:projectId/dna/status
  app.patch("/api/projects/:projectId/dna/status", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const body = await c.req.json();
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const updated = await dnaStore.updateStatus(projectId, parsed.data.status);
    if (!updated) {
      return c.json({ error: "DNA not found for project" }, 404);
    }
    return c.json(updated);
  });

  // -------------------------------------------------------------------------
  // Decisions
  // -------------------------------------------------------------------------

  // GET /api/projects/:projectId/dna/decisions
  app.get("/api/projects/:projectId/dna/decisions", async (c) => {
    const projectId = c.req.param("projectId");
    const dna = await requireDNA(projectId);
    if (!dna) {
      return c.json({ error: "DNA not found for project" }, 404);
    }

    const pinnedOnly = c.req.query("pinnedOnly") === "true";
    const decisions = await dnaStore.listDecisions(dna.id, pinnedOnly ? { pinnedOnly: true } : undefined);
    return c.json(decisions);
  });

  // POST /api/projects/:projectId/dna/decisions
  app.post("/api/projects/:projectId/dna/decisions", async (c) => {
    const projectId = c.req.param("projectId");
    const dna = await requireDNA(projectId);
    if (!dna) {
      return c.json({ error: "DNA not found for project" }, 404);
    }

    const body = await c.req.json();
    const parsed = addDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const decision = await dnaStore.addDecision(dna.id, parsed.data);
    return c.json(decision, 201);
  });

  // PATCH /api/projects/:projectId/dna/decisions/:id
  app.patch("/api/projects/:projectId/dna/decisions/:id", async (c) => {
    const projectId = c.req.param("projectId");
    const dna = await requireDNA(projectId);
    if (!dna) {
      return c.json({ error: "DNA not found for project" }, 404);
    }

    const body = await c.req.json();
    const parsed = updateDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const updated = await dnaStore.updateDecision(c.req.param("id"), parsed.data);
    if (!updated) {
      return c.json({ error: "Decision not found" }, 404);
    }
    return c.json(updated);
  });

  // DELETE /api/projects/:projectId/dna/decisions/:id
  app.delete("/api/projects/:projectId/dna/decisions/:id", async (c) => {
    const projectId = c.req.param("projectId");
    const dna = await requireDNA(projectId);
    if (!dna) {
      return c.json({ error: "DNA not found for project" }, 404);
    }

    const deleted = await dnaStore.deleteDecision(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "Decision not found" }, 404);
    }
    return c.json({ deleted: true });
  });

  // POST /api/projects/:projectId/dna/decisions/:id/pin
  app.post("/api/projects/:projectId/dna/decisions/:id/pin", async (c) => {
    const projectId = c.req.param("projectId");
    const dna = await requireDNA(projectId);
    if (!dna) {
      return c.json({ error: "DNA not found for project" }, 404);
    }

    const body = await c.req.json();
    const parsed = pinDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const updated = await dnaStore.pinDecision(c.req.param("id"), parsed.data.pinned);
    if (!updated) {
      return c.json({ error: "Decision not found" }, 404);
    }
    return c.json(updated);
  });

  // -------------------------------------------------------------------------
  // Generate DNA
  // -------------------------------------------------------------------------

  // POST /api/projects/:projectId/dna/generate
  app.post("/api/projects/:projectId/dna/generate", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    try {
      const [scanResult, pkg] = await Promise.all([
        scanProject(project.repoPath),
        readPackageJson(project.repoPath),
      ]);

      const input = buildDNAFromScan(projectId, project.name, scanResult, pkg);
      const dna = await dnaStore.upsert(input);

      return c.json({ dna, scanResult }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "DNA generation failed";
      return c.json({ error: msg }, 500);
    }
  });

  // -------------------------------------------------------------------------
  // Context endpoints
  // -------------------------------------------------------------------------

  // GET /api/context/:projectId — build and return AutoDevContext
  app.get("/api/context/:projectId", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const dna = await dnaStore.get(projectId);
    const decisions = dna ? await dnaStore.listDecisions(dna.id) : [];
    const tasks = taskStore ? await taskStore.listTasks({ projectId }) : [];

    const context: AutoDevContext = {
      projectId,
      projectName: project.name,
      repoPath: project.repoPath,
      dna,
      decisions,
      tasks,
      generatedAt: new Date().toISOString(),
    };

    return c.json(context);
  });

  // POST /api/context/:projectId/write — write context to project directory
  app.post("/api/context/:projectId/write", async (c) => {
    const projectId = c.req.param("projectId");
    const project = await requireProject(projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    const dna = await dnaStore.get(projectId);
    const decisions = dna ? await dnaStore.listDecisions(dna.id) : [];
    const tasks = taskStore ? await taskStore.listTasks({ projectId }) : [];

    const context: AutoDevContext = {
      projectId,
      projectName: project.name,
      repoPath: project.repoPath,
      dna,
      decisions,
      tasks,
      generatedAt: new Date().toISOString(),
    };

    try {
      const targetDir = project.repoPath;
      await mkdir(targetDir, { recursive: true });
      const filePath = join(targetDir, ".autodev-context.json");
      await writeFile(filePath, JSON.stringify(context, null, 2), "utf-8");
      return c.json({ written: true, path: filePath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to write context file";
      return c.json({ error: msg }, 500);
    }
  });

  return app;
}
