/**
 * Execution V2 routes — orchestrated role-based task execution.
 *
 * POST /api/tasks/:id/orchestrate   — Start orchestrated execution
 * GET  /api/tasks/:id/orchestration — Get orchestration status for a task
 * GET  /api/orchestration/active    — List all active orchestrations
 */

import { Hono } from "hono";
import type {
  ExecutionOrchestrator,
  ExecutionRequest,
  ExecutionState,
  RoleExecution,
  ExecutionStatus,
} from "../services/execution-orchestrator.js";
import type { VerificationResult } from "../services/verification-gate.js";
import type { TaskClassification, RoleName, ModelTier } from "@fennec/roles";

// ── Response types ─────────────────────────────────────

export interface RoleExecutionRecord {
  role: RoleName;
  sessionId: string;
  modelTier: ModelTier;
  status: string;
  startedAt?: string;
  completedAt?: string;
  cost: number;
  tokensUsed: number;
  error?: string;
}

export interface OrchestrationStatusRecord {
  taskId: string;
  executionId: string;
  status: ExecutionStatus;
  classification: TaskClassification;
  roles: RoleExecutionRecord[];
  totalCost: number;
  totalDuration: number;
  startedAt: string;
  completedAt?: string;
  verification?: VerificationResult;
  fixerAttempts: number;
  error?: string;
}

// ── Helpers ────────────────────────────────────────────

function roleToRecord(role: RoleExecution): RoleExecutionRecord {
  return {
    role: role.role,
    sessionId: role.sessionId,
    modelTier: role.modelTier,
    status: role.status,
    startedAt: role.startedAt?.toISOString(),
    completedAt: role.completedAt?.toISOString(),
    cost: role.cost,
    tokensUsed: role.tokensUsed,
    error: role.error,
  };
}

function stateToRecord(state: ExecutionState): OrchestrationStatusRecord {
  const totalCost = state.roles.reduce((sum, r) => sum + r.cost, 0);
  const endTime = state.completedAt ?? new Date();
  const totalDuration = endTime.getTime() - state.startedAt.getTime();

  return {
    taskId: state.request.taskId,
    executionId: state.id,
    status: state.status,
    classification: state.classification,
    roles: state.roles.map(roleToRecord),
    totalCost,
    totalDuration,
    startedAt: state.startedAt.toISOString(),
    completedAt: state.completedAt?.toISOString(),
    verification: state.verification,
    fixerAttempts: state.fixerAttempts,
    error: state.error,
  };
}

// ── Store interface for task lookup ────────────────────

export interface TaskLookupStore {
  getById(id: string): Promise<{
    id: string;
    projectId: string;
    title: string;
    description?: string | null;
    tags?: string[] | null;
  } | null>;
}

export interface ProjectLookupStore {
  getById(id: string): Promise<{
    id: string;
    path: string;
  } | null>;
}

// ── Routes ─────────────────────────────────────────────

export function executionV2Routes(
  orchestrator: ExecutionOrchestrator,
  taskStore: TaskLookupStore,
  projectStore: ProjectLookupStore,
): Hono {
  const app = new Hono();

  // POST /api/tasks/:id/orchestrate — Start orchestrated execution
  app.post("/api/tasks/:id/orchestrate", async (c) => {
    const taskId = c.req.param("id");

    // Check if already running
    const existing = orchestrator.getByTaskId(taskId);
    if (existing && existing.status === "running") {
      return c.json(
        { error: "Task is already being orchestrated", executionId: existing.id },
        409,
      );
    }

    // Look up task
    const task = await taskStore.getById(taskId);
    if (!task) {
      return c.json({ error: "Task not found" }, 404);
    }

    // Look up project for the path
    const project = await projectStore.getById(task.projectId);
    if (!project) {
      return c.json({ error: "Project not found" }, 404);
    }

    // Parse optional body overrides
    let bodyOverrides: {
      fileScope?: string[];
      affectedPackages?: string[];
    } = {};
    try {
      const raw = await c.req.text();
      if (raw.trim().length > 0) {
        bodyOverrides = JSON.parse(raw) as typeof bodyOverrides;
      }
    } catch {
      // No body or invalid JSON — use defaults
    }

    const request: ExecutionRequest = {
      taskId: task.id,
      projectId: task.projectId,
      projectPath: project.path,
      title: task.title,
      description: task.description ?? undefined,
      tags: task.tags ?? undefined,
      fileScope: bodyOverrides.fileScope,
      affectedPackages: bodyOverrides.affectedPackages,
    };

    // Start execution in the background — don't await it
    const executionPromise = orchestrator.execute(request);

    // Return immediately with accepted status
    // Check if execution state was created
    const state = orchestrator.getByTaskId(taskId);

    // Fire and forget the execution promise (errors are handled inside execute())
    void executionPromise;

    if (state) {
      return c.json(stateToRecord(state), 202);
    }

    // If execution failed immediately (e.g., budget), wait for the result
    const result = await executionPromise;
    return c.json(result, result.status === "failed" ? 422 : 202);
  });

  // GET /api/tasks/:id/orchestration — Get orchestration status
  app.get("/api/tasks/:id/orchestration", (c) => {
    const taskId = c.req.param("id");
    const state = orchestrator.getByTaskId(taskId);

    if (!state) {
      return c.json({ error: "No orchestration found for this task" }, 404);
    }

    return c.json(stateToRecord(state));
  });

  // GET /api/orchestration/active — List active orchestrations
  app.get("/api/orchestration/active", (c) => {
    const active = orchestrator.getActive();
    return c.json(active.map(stateToRecord));
  });

  return app;
}
