import { Hono } from "hono";
import type { WorkflowEngine } from "@fennec/sdlc";

export interface WorkflowInstanceRecord {
  id: string;
  taskId: string;
  projectId: string;
  type: "full" | "light";
  status: string;
  currentStep: string | null;
  steps: Array<{
    name: string;
    status: string;
    enteredAt?: string;
    completedAt?: string;
    metadata?: Record<string, unknown>;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowStore {
  create(data: {
    taskId: string;
    projectId: string;
    type: "full" | "light";
    status: string;
    currentStep: string | null;
    steps: WorkflowInstanceRecord["steps"];
  }): Promise<WorkflowInstanceRecord>;
  get(id: string): Promise<WorkflowInstanceRecord | null>;
  getByTaskId(taskId: string): Promise<WorkflowInstanceRecord | null>;
  list(status?: string): Promise<WorkflowInstanceRecord[]>;
  update(
    id: string,
    data: Partial<Pick<WorkflowInstanceRecord, "status" | "currentStep" | "steps">>,
  ): Promise<WorkflowInstanceRecord | null>;
}

export function workflowRoutes(store: WorkflowStore, engine: WorkflowEngine): Hono {
  const app = new Hono();

  app.get("/api/workflows", async (c) => {
    const status = c.req.query("status");
    const workflows = await store.list(status);
    return c.json(workflows);
  });

  app.get("/api/workflows/:id", async (c) => {
    const workflow = await store.get(c.req.param("id"));
    if (!workflow) {
      return c.json({ error: "Workflow not found" }, 404);
    }
    return c.json(workflow);
  });

  app.get("/api/workflows/task/:taskId", async (c) => {
    const workflow = await store.getByTaskId(c.req.param("taskId"));
    if (!workflow) {
      return c.json({ error: "Workflow not found for this task" }, 404);
    }
    return c.json(workflow);
  });

  app.post("/api/workflows/:id/step/:step/complete", async (c) => {
    const workflowId = c.req.param("id");
    const stepName = c.req.param("step");
    const dbWorkflow = await store.get(workflowId);
    if (!dbWorkflow) {
      return c.json({ error: "Workflow not found" }, 404);
    }

    // Sync to in-memory engine, execute transition, persist back
    const engineWf = syncToEngine(engine, dbWorkflow);
    try {
      const updated = await engine.completeStep(
        engineWf.id,
        stepName as Parameters<typeof engine.completeStep>[1],
      );
      const persisted = await store.update(workflowId, {
        status: updated.status,
        currentStep: updated.currentStep,
        steps: updated.steps.map(serializeStep),
      });
      return c.json(persisted);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: message }, 400);
    }
  });

  app.post("/api/workflows/:id/step/:step/skip", async (c) => {
    const workflowId = c.req.param("id");
    const stepName = c.req.param("step");
    const dbWorkflow = await store.get(workflowId);
    if (!dbWorkflow) {
      return c.json({ error: "Workflow not found" }, 404);
    }

    const engineWf = syncToEngine(engine, dbWorkflow);
    try {
      const updated = await engine.skipStep(
        engineWf.id,
        stepName as Parameters<typeof engine.skipStep>[1],
      );
      const persisted = await store.update(workflowId, {
        status: updated.status,
        currentStep: updated.currentStep,
        steps: updated.steps.map(serializeStep),
      });
      return c.json(persisted);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: message }, 400);
    }
  });

  return app;
}

/**
 * Load a DB workflow record into the in-memory WorkflowEngine
 * so we can use its transition logic, then persist changes back.
 */
function syncToEngine(engine: WorkflowEngine, record: WorkflowInstanceRecord) {
  // If already in engine memory, use it; otherwise create from DB record
  let wf = engine.get(record.id);
  if (!wf) {
    // Reconstruct from DB — use create with the task info, then override
    // We use a trick: create with the record's ID suffix
    wf = {
      id: record.id,
      type: record.type,
      status: record.status as "pending" | "active" | "completed" | "failed" | "cancelled",
      taskId: record.taskId,
      projectId: record.projectId,
      steps: record.steps.map((s) => ({
        name: s.name as "idea" | "elaboration" | "proposal" | "task" | "execute" | "verify",
        status: s.status as "pending" | "active" | "completed" | "skipped" | "failed",
        enteredAt: s.enteredAt,
        completedAt: s.completedAt,
        metadata: s.metadata,
      })),
      currentStep: record.currentStep as "idea" | "elaboration" | "proposal" | "task" | "execute" | "verify" | null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
    // Inject directly into engine's internal map via create + override
    // Since engine.create uses its own ID scheme, we work around by
    // creating a dummy, removing it, and inserting ours manually.
    // But the engine doesn't expose a set() method, so we access via
    // the fact that completeStep/skipStep just call get() internally.
    // Instead, let's just use the engine's create method with matching taskId
    // and let the engine assign its own ID.
    const input = {
      taskId: record.taskId,
      projectId: record.projectId,
      title: "",
      description: "",
      tags: [] as string[],
      priority: "medium",
    };
    const existing = engine.getByTaskId(record.taskId);
    if (existing) {
      engine.remove(existing.id);
    }
    const created = engine.create(input, record.type);
    // Now manually sync the state
    created.status = wf.status;
    created.currentStep = wf.currentStep;
    created.steps = wf.steps;
    created.updatedAt = wf.updatedAt;
    return created;
  }
  return wf;
}

function serializeStep(step: { name: string; status: string; enteredAt?: string; completedAt?: string; metadata?: Record<string, unknown> }) {
  return {
    name: step.name,
    status: step.status,
    enteredAt: step.enteredAt,
    completedAt: step.completedAt,
    metadata: step.metadata,
  };
}
