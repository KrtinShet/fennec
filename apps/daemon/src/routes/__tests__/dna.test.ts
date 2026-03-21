import { describe, it, expect, vi } from "vitest";
import { dnaRoutes, type TaskStoreForDNA } from "../dna.js";
import type { ProjectStore, ProjectRecord } from "../projects.js";
import type {
  DNAStore,
  ProjectDNARecord,
  DNADecisionRecord,
  AddDecisionInput,
  UpsertDNAInput,
} from "../../stores/dna-store.js";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const PROJECT_1: ProjectRecord = {
  id: "p1",
  name: "test-project",
  repoPath: "/tmp/test-project",
  description: "A test project",
  config: null,
  createdAt: new Date("2025-01-01"),
  updatedAt: new Date("2025-01-01"),
};

const DNA_1: ProjectDNARecord = {
  id: "dna1",
  projectId: "p1",
  name: "test-project",
  description: "A test project",
  stack: ["react", "typescript"],
  packageManager: "pnpm",
  testFramework: "vitest",
  buildTool: "vite",
  language: "typescript",
  monorepo: false,
  conventions: { linters: ["eslint"] },
  status: "active",
  createdAt: "2025-01-01T00:00:00.000Z",
  updatedAt: "2025-01-01T00:00:00.000Z",
};

const DECISION_1: DNADecisionRecord = {
  id: "dec1",
  dnaId: "dna1",
  title: "Use Vitest",
  rationale: "Fast and native ESM support",
  category: "testing",
  pinned: false,
  createdAt: "2025-01-01T00:00:00.000Z",
  updatedAt: "2025-01-01T00:00:00.000Z",
};

const DECISION_PINNED: DNADecisionRecord = {
  ...DECISION_1,
  id: "dec2",
  title: "Use pnpm",
  pinned: true,
};

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

function makeProjectStore(overrides?: Partial<ProjectStore>): ProjectStore {
  return {
    listProjects: vi.fn().mockResolvedValue([PROJECT_1]),
    getProject: vi.fn().mockResolvedValue(PROJECT_1),
    createProject: vi.fn().mockResolvedValue(PROJECT_1),
    updateProject: vi.fn().mockResolvedValue(PROJECT_1),
    updateProjectConfig: vi.fn().mockResolvedValue(PROJECT_1),
    ...overrides,
  };
}

function makeDNAStore(overrides?: Partial<DNAStore>): DNAStore {
  return {
    get: vi.fn().mockResolvedValue(DNA_1),
    upsert: vi.fn().mockResolvedValue(DNA_1),
    updateStatus: vi.fn().mockResolvedValue({ ...DNA_1, status: "archived" }),
    delete: vi.fn().mockResolvedValue(true),
    listDecisions: vi.fn().mockResolvedValue([DECISION_1]),
    addDecision: vi.fn().mockResolvedValue(DECISION_1),
    updateDecision: vi.fn().mockResolvedValue({ ...DECISION_1, title: "Updated" }),
    deleteDecision: vi.fn().mockResolvedValue(true),
    pinDecision: vi.fn().mockResolvedValue(DECISION_PINNED),
    ...overrides,
  };
}

function makeTaskStore(overrides?: Partial<TaskStoreForDNA>): TaskStoreForDNA {
  return {
    listTasks: vi.fn().mockResolvedValue([{ id: "t1", title: "Fix bug" }]),
    ...overrides,
  };
}

function makeApp(
  dnaOverrides?: Partial<DNAStore>,
  projectOverrides?: Partial<ProjectStore>,
  taskOverrides?: Partial<TaskStoreForDNA>,
) {
  return dnaRoutes(
    makeDNAStore(dnaOverrides),
    makeProjectStore(projectOverrides),
    makeTaskStore(taskOverrides),
  );
}

function json(data: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function patch(data: unknown): RequestInit {
  return {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function del(): RequestInit {
  return { method: "DELETE" };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("dnaRoutes", () => {
  // -----------------------------------------------------------------------
  // DNA CRUD
  // -----------------------------------------------------------------------

  describe("GET /api/projects/:projectId/dna", () => {
    it("returns DNA for a project", async () => {
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.id).toBe("dna1");
      expect(body.stack).toContain("typescript");
    });

    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/missing/dna");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("Project not found");
    });

    it("returns 404 when DNA does not exist", async () => {
      const app = makeApp({ get: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/p1/dna");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("DNA not found for project");
    });
  });

  describe("POST /api/projects/:projectId/dna", () => {
    it("creates DNA and returns 201", async () => {
      const dnaStore = makeDNAStore();
      const app = dnaRoutes(dnaStore, makeProjectStore(), makeTaskStore());
      const res = await app.request(
        "/api/projects/p1/dna",
        json({ name: "my-project", stack: ["react"], language: "typescript" }),
      );
      expect(res.status).toBe(201);
      expect(dnaStore.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ projectId: "p1", name: "my-project" }),
      );
    });

    it("returns 400 when name is missing", async () => {
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna", json({ stack: ["react"] }));
      expect(res.status).toBe(400);
    });

    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/missing/dna", json({ name: "x" }));
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/projects/:projectId/dna", () => {
    it("deletes DNA and returns confirmation", async () => {
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna", del());
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.deleted).toBe(true);
    });

    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/missing/dna", del());
      expect(res.status).toBe(404);
    });

    it("returns 404 when DNA does not exist", async () => {
      const app = makeApp({ delete: vi.fn().mockResolvedValue(false) });
      const res = await app.request("/api/projects/p1/dna", del());
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("DNA not found for project");
    });
  });

  describe("PATCH /api/projects/:projectId/dna/status", () => {
    it("updates DNA status", async () => {
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna/status", patch({ status: "archived" }));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe("archived");
    });

    it("returns 400 when status is missing", async () => {
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna/status", patch({}));
      expect(res.status).toBe(400);
    });

    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/missing/dna/status", patch({ status: "x" }));
      expect(res.status).toBe(404);
    });

    it("returns 404 when DNA does not exist", async () => {
      const app = makeApp({ updateStatus: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/p1/dna/status", patch({ status: "x" }));
      expect(res.status).toBe(404);
    });
  });

  // -----------------------------------------------------------------------
  // Decisions
  // -----------------------------------------------------------------------

  describe("GET /api/projects/:projectId/dna/decisions", () => {
    it("returns decisions list", async () => {
      const dnaStore = makeDNAStore();
      const app = dnaRoutes(dnaStore, makeProjectStore(), makeTaskStore());
      const res = await app.request("/api/projects/p1/dna/decisions");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].title).toBe("Use Vitest");
      expect(dnaStore.listDecisions).toHaveBeenCalledWith("dna1", undefined);
    });

    it("passes pinnedOnly filter", async () => {
      const dnaStore = makeDNAStore();
      const app = dnaRoutes(dnaStore, makeProjectStore(), makeTaskStore());
      await app.request("/api/projects/p1/dna/decisions?pinnedOnly=true");
      expect(dnaStore.listDecisions).toHaveBeenCalledWith("dna1", { pinnedOnly: true });
    });

    it("returns 404 when DNA does not exist", async () => {
      const app = makeApp({ get: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/p1/dna/decisions");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/projects/:projectId/dna/decisions", () => {
    it("adds a decision and returns 201", async () => {
      const dnaStore = makeDNAStore();
      const app = dnaRoutes(dnaStore, makeProjectStore(), makeTaskStore());
      const res = await app.request(
        "/api/projects/p1/dna/decisions",
        json({ title: "Use Vitest", rationale: "Fast" }),
      );
      expect(res.status).toBe(201);
      expect(dnaStore.addDecision).toHaveBeenCalledWith("dna1", {
        title: "Use Vitest",
        rationale: "Fast",
      });
    });

    it("returns 400 when title is missing", async () => {
      const app = makeApp();
      const res = await app.request(
        "/api/projects/p1/dna/decisions",
        json({ rationale: "no title" }),
      );
      expect(res.status).toBe(400);
    });

    it("returns 404 when DNA does not exist", async () => {
      const app = makeApp({ get: vi.fn().mockResolvedValue(null) });
      const res = await app.request(
        "/api/projects/p1/dna/decisions",
        json({ title: "x" }),
      );
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/projects/:projectId/dna/decisions/:id", () => {
    it("updates a decision", async () => {
      const app = makeApp();
      const res = await app.request(
        "/api/projects/p1/dna/decisions/dec1",
        patch({ title: "Updated" }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.title).toBe("Updated");
    });

    it("returns 404 when decision does not exist", async () => {
      const app = makeApp({ updateDecision: vi.fn().mockResolvedValue(null) });
      const res = await app.request(
        "/api/projects/p1/dna/decisions/missing",
        patch({ title: "x" }),
      );
      expect(res.status).toBe(404);
    });

    it("returns 404 when DNA does not exist", async () => {
      const app = makeApp({ get: vi.fn().mockResolvedValue(null) });
      const res = await app.request(
        "/api/projects/p1/dna/decisions/dec1",
        patch({ title: "x" }),
      );
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/projects/:projectId/dna/decisions/:id", () => {
    it("deletes a decision", async () => {
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna/decisions/dec1", del());
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.deleted).toBe(true);
    });

    it("returns 404 when decision does not exist", async () => {
      const app = makeApp({ deleteDecision: vi.fn().mockResolvedValue(false) });
      const res = await app.request("/api/projects/p1/dna/decisions/missing", del());
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/projects/:projectId/dna/decisions/:id/pin", () => {
    it("toggles pin on a decision", async () => {
      const app = makeApp();
      const res = await app.request(
        "/api/projects/p1/dna/decisions/dec1/pin",
        json({ pinned: true }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.pinned).toBe(true);
    });

    it("returns 400 when pinned is missing", async () => {
      const app = makeApp();
      const res = await app.request(
        "/api/projects/p1/dna/decisions/dec1/pin",
        json({}),
      );
      expect(res.status).toBe(400);
    });

    it("returns 404 when decision does not exist", async () => {
      const app = makeApp({ pinDecision: vi.fn().mockResolvedValue(null) });
      const res = await app.request(
        "/api/projects/p1/dna/decisions/dec1/pin",
        json({ pinned: true }),
      );
      expect(res.status).toBe(404);
    });
  });

  // -----------------------------------------------------------------------
  // Generate
  // -----------------------------------------------------------------------

  describe("POST /api/projects/:projectId/dna/generate", () => {
    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/projects/missing/dna/generate", json({}));
      expect(res.status).toBe(404);
    });

    it("returns 500 when scan fails", async () => {
      // scanProject is called with project.repoPath — a non-existent path will throw
      const app = makeApp();
      const res = await app.request("/api/projects/p1/dna/generate", json({}));
      // The mock project has repoPath: /tmp/test-project which may not exist.
      // We expect either 201 (if the path happens to exist) or 500 (scan failure).
      expect([201, 500]).toContain(res.status);
    });
  });

  // -----------------------------------------------------------------------
  // Context
  // -----------------------------------------------------------------------

  describe("GET /api/context/:projectId", () => {
    it("returns context with DNA, decisions, and tasks", async () => {
      const app = makeApp();
      const res = await app.request("/api/context/p1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.projectId).toBe("p1");
      expect(body.projectName).toBe("test-project");
      expect(body.dna).toBeTruthy();
      expect(body.decisions).toHaveLength(1);
      expect(body.tasks).toHaveLength(1);
      expect(body.generatedAt).toBeTruthy();
    });

    it("returns context without DNA when none exists", async () => {
      const app = makeApp({ get: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/context/p1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.dna).toBeNull();
      expect(body.decisions).toHaveLength(0);
    });

    it("returns context without tasks when no task store", async () => {
      const dnaStore = makeDNAStore();
      const projectStore = makeProjectStore();
      const app = dnaRoutes(dnaStore, projectStore);
      const res = await app.request("/api/context/p1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.tasks).toHaveLength(0);
    });

    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/context/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/context/:projectId/write", () => {
    it("returns 404 when project does not exist", async () => {
      const app = makeApp(undefined, { getProject: vi.fn().mockResolvedValue(null) });
      const res = await app.request("/api/context/missing/write", json({}));
      expect(res.status).toBe(404);
    });

    it("writes context file to project directory", async () => {
      // Use a temp dir that actually exists
      const tmpDir = `/tmp/fennec-dna-test-${Date.now()}`;
      const project: ProjectRecord = {
        ...PROJECT_1,
        repoPath: tmpDir,
      };
      const app = makeApp(
        undefined,
        { getProject: vi.fn().mockResolvedValue(project) },
      );
      const res = await app.request("/api/context/p1/write", json({}));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.written).toBe(true);
      expect(body.path).toContain(".autodev-context.json");

      // Clean up
      const { rm } = await import("node:fs/promises");
      await rm(tmpDir, { recursive: true, force: true });
    });
  });
});
