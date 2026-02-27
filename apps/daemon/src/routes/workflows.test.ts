import { describe, it, expect, vi } from "vitest";
import { workflowRoutes, type WorkflowStore, type WorkflowInstanceRecord } from "./workflows.js";
import type { WorkflowEngine } from "@fennec/sdlc";

const WORKFLOW_1: WorkflowInstanceRecord = {
  id: "wf1",
  taskId: "t1",
  projectId: "p1",
  type: "full",
  status: "active",
  currentStep: "task",
  steps: [
    { name: "idea", status: "completed", enteredAt: "2025-01-01T00:00:00Z", completedAt: "2025-01-01T01:00:00Z" },
    { name: "elaboration", status: "completed", enteredAt: "2025-01-01T01:00:00Z", completedAt: "2025-01-01T02:00:00Z" },
    { name: "proposal", status: "completed", enteredAt: "2025-01-01T02:00:00Z", completedAt: "2025-01-01T03:00:00Z" },
    { name: "task", status: "active", enteredAt: "2025-01-01T03:00:00Z" },
    { name: "execute", status: "pending" },
    { name: "verify", status: "pending" },
  ],
  createdAt: new Date("2025-01-01"),
  updatedAt: new Date("2025-01-01"),
};

function makeStore(overrides?: Partial<WorkflowStore>): WorkflowStore {
  return {
    create: vi.fn().mockResolvedValue(WORKFLOW_1),
    get: vi.fn().mockResolvedValue(WORKFLOW_1),
    getByTaskId: vi.fn().mockResolvedValue(WORKFLOW_1),
    list: vi.fn().mockResolvedValue([WORKFLOW_1]),
    update: vi.fn().mockResolvedValue({ ...WORKFLOW_1, currentStep: "execute" }),
    ...overrides,
  };
}

function makeEngine(): WorkflowEngine {
  const completedWf = {
    id: "wf1",
    type: "full" as const,
    status: "active" as const,
    taskId: "t1",
    projectId: "p1",
    steps: WORKFLOW_1.steps.map((s) => ({
      ...s,
      name: s.name as "idea" | "elaboration" | "proposal" | "task" | "execute" | "verify",
      status: s.status as "pending" | "active" | "completed" | "skipped" | "failed",
    })),
    currentStep: "execute" as const,
    createdAt: "2025-01-01T00:00:00Z",
    updatedAt: "2025-01-01T00:00:00Z",
  };

  return {
    create: vi.fn().mockReturnValue(completedWf),
    get: vi.fn().mockReturnValue(undefined),
    getByTaskId: vi.fn().mockReturnValue(undefined),
    remove: vi.fn(),
    completeStep: vi.fn().mockResolvedValue(completedWf),
    skipStep: vi.fn().mockResolvedValue(completedWf),
    classify: vi.fn(),
  } as unknown as WorkflowEngine;
}

describe("workflowRoutes", () => {
  describe("GET /api/workflows", () => {
    it("returns workflow list", async () => {
      const app = workflowRoutes(makeStore(), makeEngine());
      const res = await app.request("/api/workflows");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].type).toBe("full");
    });

    it("passes status filter", async () => {
      const store = makeStore();
      const app = workflowRoutes(store, makeEngine());
      await app.request("/api/workflows?status=active");
      expect(store.list).toHaveBeenCalledWith("active");
    });
  });

  describe("GET /api/workflows/:id", () => {
    it("returns workflow by id", async () => {
      const app = workflowRoutes(makeStore(), makeEngine());
      const res = await app.request("/api/workflows/wf1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.currentStep).toBe("task");
    });

    it("returns 404 for missing workflow", async () => {
      const app = workflowRoutes(makeStore({ get: vi.fn().mockResolvedValue(null) }), makeEngine());
      const res = await app.request("/api/workflows/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/workflows/task/:taskId", () => {
    it("returns workflow by task id", async () => {
      const app = workflowRoutes(makeStore(), makeEngine());
      const res = await app.request("/api/workflows/task/t1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.taskId).toBe("t1");
    });

    it("returns 404 for missing task workflow", async () => {
      const app = workflowRoutes(makeStore({ getByTaskId: vi.fn().mockResolvedValue(null) }), makeEngine());
      const res = await app.request("/api/workflows/task/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/workflows/:id/step/:step/complete", () => {
    it("completes a workflow step", async () => {
      const store = makeStore();
      const engine = makeEngine();
      const app = workflowRoutes(store, engine);
      const res = await app.request("/api/workflows/wf1/step/task/complete", { method: "POST" });
      expect(res.status).toBe(200);
      expect(engine.completeStep).toHaveBeenCalled();
      expect(store.update).toHaveBeenCalled();
    });

    it("returns 404 for missing workflow", async () => {
      const app = workflowRoutes(makeStore({ get: vi.fn().mockResolvedValue(null) }), makeEngine());
      const res = await app.request("/api/workflows/missing/step/task/complete", { method: "POST" });
      expect(res.status).toBe(404);
    });

    it("returns 400 on engine error", async () => {
      const engine = makeEngine();
      (engine.completeStep as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("Invalid transition"));
      const app = workflowRoutes(makeStore(), engine);
      const res = await app.request("/api/workflows/wf1/step/task/complete", { method: "POST" });
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe("Invalid transition");
    });
  });

  describe("POST /api/workflows/:id/step/:step/skip", () => {
    it("skips a workflow step", async () => {
      const store = makeStore();
      const engine = makeEngine();
      const app = workflowRoutes(store, engine);
      const res = await app.request("/api/workflows/wf1/step/elaboration/skip", { method: "POST" });
      expect(res.status).toBe(200);
      expect(engine.skipStep).toHaveBeenCalled();
      expect(store.update).toHaveBeenCalled();
    });

    it("returns 404 for missing workflow", async () => {
      const app = workflowRoutes(makeStore({ get: vi.fn().mockResolvedValue(null) }), makeEngine());
      const res = await app.request("/api/workflows/missing/step/idea/skip", { method: "POST" });
      expect(res.status).toBe(404);
    });

    it("returns 400 on engine error", async () => {
      const engine = makeEngine();
      (engine.skipStep as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("Cannot skip completed step"));
      const app = workflowRoutes(makeStore(), engine);
      const res = await app.request("/api/workflows/wf1/step/idea/skip", { method: "POST" });
      expect(res.status).toBe(400);
    });
  });
});
