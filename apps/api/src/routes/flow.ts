import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import {
  getFlowTemplates,
  getFlowsByProject,
  getFlowById,
  createFlow,
  updateFlow,
  deleteFlow,
  triggerFlowRun,
  getFlowRuns,
  getFlowRunSteps,
  getFlowApprovals,
  approveFlowRun,
  rejectFlowRun,
} from "../services/flow";

const flowRoutes = new Hono<AuthEnv>();

// GET /flow-templates
flowRoutes.get("/flow-templates", async (c) => {
  const db = getDb();
  const templates = await getFlowTemplates({ db });
  return c.json({ data: templates });
});

// GET /projects/:projectId/flows
flowRoutes.get("/projects/:projectId/flows", async (c) => {
  const { projectId } = c.req.param();
  const db = getDb();
  const flows = await getFlowsByProject({ db, projectId });
  return c.json({ data: flows });
});

// POST /projects/:projectId/flows
flowRoutes.post("/projects/:projectId/flows", async (c) => {
  const { projectId } = c.req.param();
  const body = await c.req.json();
  const db = getDb();
  const created = await createFlow({
    db,
    projectId,
    name: body.name,
    description: body.description,
    templateId: body.templateId,
    config: body.config,
  });
  return c.json({ data: created }, 201);
});

// GET /projects/:projectId/flows/:id
flowRoutes.get("/projects/:projectId/flows/:id", async (c) => {
  const { projectId, id } = c.req.param();
  const db = getDb();
  const found = await getFlowById({ db, flowId: id, projectId });
  return c.json({ data: found });
});

// PUT /projects/:projectId/flows/:id
flowRoutes.put("/projects/:projectId/flows/:id", async (c) => {
  const { projectId, id } = c.req.param();
  const body = await c.req.json();
  const db = getDb();
  const updated = await updateFlow({
    db,
    flowId: id,
    projectId,
    updates: body,
  });
  return c.json({ data: updated });
});

// DELETE /projects/:projectId/flows/:id
flowRoutes.delete("/projects/:projectId/flows/:id", async (c) => {
  const { projectId, id } = c.req.param();
  const db = getDb();
  const deleted = await deleteFlow({ db, flowId: id, projectId });
  return c.json({ data: deleted });
});

// POST /projects/:projectId/flows/:id/trigger
flowRoutes.post("/projects/:projectId/flows/:id/trigger", async (c) => {
  const { projectId, id } = c.req.param();
  const body = await c.req.json().catch(() => ({}));
  const db = getDb();
  const run = await triggerFlowRun({
    db,
    flowId: id,
    projectId,
    input: body.input,
  });
  return c.json({ data: run }, 201);
});

// GET /flows/:id/runs
flowRoutes.get("/flows/:id/runs", async (c) => {
  const { id } = c.req.param();
  const db = getDb();
  const runs = await getFlowRuns({ db, flowId: id });
  return c.json({ data: runs });
});

// GET /flow-runs/:id/steps
flowRoutes.get("/flow-runs/:id/steps", async (c) => {
  const { id } = c.req.param();
  const db = getDb();
  const steps = await getFlowRunSteps({ db, flowRunId: id });
  return c.json({ data: steps });
});

// GET /projects/:projectId/flow-approvals
flowRoutes.get("/projects/:projectId/flow-approvals", async (c) => {
  const { projectId } = c.req.param();
  const db = getDb();
  const approvals = await getFlowApprovals({ db, projectId });
  return c.json({ data: approvals });
});

// POST /flow-approvals/:id/approve
flowRoutes.post("/flow-approvals/:id/approve", async (c) => {
  const { id } = c.req.param();
  const body = await c.req.json();
  const db = getDb();
  const approval = await approveFlowRun({
    db,
    approvalId: id,
    userId: c.get("userId"),
  });
  return c.json({ data: approval });
});

// POST /flow-approvals/:id/reject
flowRoutes.post("/flow-approvals/:id/reject", async (c) => {
  const { id } = c.req.param();
  const body = await c.req.json();
  const db = getDb();
  const approval = await rejectFlowRun({
    db,
    approvalId: id,
    userId: c.get("userId"),
    comment: body.comment,
  });
  return c.json({ data: approval });
});

export { flowRoutes };
