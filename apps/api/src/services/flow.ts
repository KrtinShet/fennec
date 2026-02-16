import { type DB } from "../lib/db";
import {
  flow,
  flowTemplate,
  flowRun,
  flowRunStep,
  flowApproval,
} from "@fennec/db";
import { eq, and } from "drizzle-orm";
import { NotFoundError } from "../lib/errors";
import { resumeFlowAfterApproval } from "./flow-engine";

export async function getFlowTemplates({ db }: { db: DB }) {
  return db.select().from(flowTemplate);
}

export async function getFlowsByProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  return db.select().from(flow).where(eq(flow.projectId, projectId));
}

export async function getFlowById({
  db,
  flowId,
  projectId,
}: {
  db: DB;
  flowId: string;
  projectId: string;
}) {
  const [row] = await db
    .select()
    .from(flow)
    .where(and(eq(flow.id, flowId), eq(flow.projectId, projectId)));
  if (!row) throw new NotFoundError("Flow", flowId);
  return row;
}

export async function createFlow({
  db,
  projectId,
  name,
  description,
  templateId,
  config,
}: {
  db: DB;
  projectId: string;
  name: string;
  description?: string;
  templateId?: string;
  config?: unknown;
}) {
  const [created] = await db
    .insert(flow)
    .values({ projectId, name, description, templateId, config })
    .returning();
  return created;
}

export async function updateFlow({
  db,
  flowId,
  projectId,
  updates,
}: {
  db: DB;
  flowId: string;
  projectId: string;
  updates: Partial<{
    name: string;
    description: string;
    config: unknown;
    status: "active" | "disabled" | "draft";
  }>;
}) {
  const [updated] = await db
    .update(flow)
    .set(updates)
    .where(and(eq(flow.id, flowId), eq(flow.projectId, projectId)))
    .returning();
  if (!updated) throw new NotFoundError("Flow", flowId);
  return updated;
}

export async function deleteFlow({
  db,
  flowId,
  projectId,
}: {
  db: DB;
  flowId: string;
  projectId: string;
}) {
  const [deleted] = await db
    .delete(flow)
    .where(and(eq(flow.id, flowId), eq(flow.projectId, projectId)))
    .returning();
  if (!deleted) throw new NotFoundError("Flow", flowId);
  return deleted;
}

export async function triggerFlowRun({
  db,
  flowId,
  projectId,
  input,
}: {
  db: DB;
  flowId: string;
  projectId: string;
  input?: unknown;
}) {
  // Verify the flow belongs to the project before triggering a run
  await getFlowById({ db, flowId, projectId });
  const [run] = await db
    .insert(flowRun)
    .values({ flowId, input, status: "running", startedAt: new Date() })
    .returning();
  return run;
}

export async function getFlowRuns({ db, flowId }: { db: DB; flowId: string }) {
  return db.select().from(flowRun).where(eq(flowRun.flowId, flowId));
}

export async function getFlowRunSteps({
  db,
  flowRunId,
}: {
  db: DB;
  flowRunId: string;
}) {
  return db
    .select()
    .from(flowRunStep)
    .where(eq(flowRunStep.flowRunId, flowRunId));
}

export async function getFlowApprovals({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  return db
    .select({
      approval: flowApproval,
      run: flowRun,
      flow: flow,
    })
    .from(flowApproval)
    .innerJoin(flowRun, eq(flowApproval.flowRunId, flowRun.id))
    .innerJoin(flow, eq(flowRun.flowId, flow.id))
    .where(
      and(eq(flow.projectId, projectId), eq(flowApproval.status, "pending")),
    );
}

export async function approveFlowRun({
  db,
  approvalId,
  userId,
}: {
  db: DB;
  approvalId: string;
  userId: string;
}) {
  const [approval] = await db
    .update(flowApproval)
    .set({ status: "approved", approvedBy: userId })
    .where(eq(flowApproval.id, approvalId))
    .returning();
  if (!approval) throw new NotFoundError("FlowApproval", approvalId);

  await db
    .update(flowRun)
    .set({ status: "approved" })
    .where(eq(flowRun.id, approval.flowRunId));

  // Resume flow execution after approval
  try {
    await resumeFlowAfterApproval({ db, flowRunId: approval.flowRunId });
  } catch {
    // Resume errors are captured in the flow run status
  }

  return approval;
}

export async function rejectFlowRun({
  db,
  approvalId,
  userId,
  comment,
}: {
  db: DB;
  approvalId: string;
  userId: string;
  comment?: string;
}) {
  const [approval] = await db
    .update(flowApproval)
    .set({ status: "rejected", approvedBy: userId, comment })
    .where(eq(flowApproval.id, approvalId))
    .returning();
  if (!approval) throw new NotFoundError("FlowApproval", approvalId);

  await db
    .update(flowRun)
    .set({ status: "rejected" })
    .where(eq(flowRun.id, approval.flowRunId));

  return approval;
}
