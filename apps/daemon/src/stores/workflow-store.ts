import { eq } from "drizzle-orm";
import { workflowInstances, type Database } from "@fennec/db";
import type { WorkflowStore, WorkflowInstanceRecord } from "../routes/workflows.js";

export class DrizzleWorkflowStore implements WorkflowStore {
  constructor(private db: Database) {}

  async create(data: {
    taskId: string;
    projectId: string;
    type: "full" | "light";
    status: string;
    currentStep: string | null;
    steps: WorkflowInstanceRecord["steps"];
  }): Promise<WorkflowInstanceRecord> {
    const rows = await this.db
      .insert(workflowInstances)
      .values({
        taskId: data.taskId,
        projectId: data.projectId,
        type: data.type,
        status: data.status,
        currentStep: data.currentStep,
        steps: data.steps,
      })
      .returning();
    const row = rows[0]!;
    return this.toRecord(row);
  }

  async get(id: string): Promise<WorkflowInstanceRecord | null> {
    const rows = await this.db
      .select()
      .from(workflowInstances)
      .where(eq(workflowInstances.id, id));
    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async getByTaskId(taskId: string): Promise<WorkflowInstanceRecord | null> {
    const rows = await this.db
      .select()
      .from(workflowInstances)
      .where(eq(workflowInstances.taskId, taskId));
    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async list(status?: string): Promise<WorkflowInstanceRecord[]> {
    if (status) {
      const rows = await this.db
        .select()
        .from(workflowInstances)
        .where(eq(workflowInstances.status, status));
      return rows.map((r) => this.toRecord(r));
    }
    const rows = await this.db.select().from(workflowInstances);
    return rows.map((r) => this.toRecord(r));
  }

  async update(
    id: string,
    data: Partial<Pick<WorkflowInstanceRecord, "status" | "currentStep" | "steps">>,
  ): Promise<WorkflowInstanceRecord | null> {
    const values: Record<string, unknown> = { updatedAt: new Date() };
    if ("status" in data) values["status"] = data.status;
    if ("currentStep" in data) values["currentStep"] = data.currentStep;
    if ("steps" in data) values["steps"] = data.steps;

    const rows = await this.db
      .update(workflowInstances)
      .set(values)
      .where(eq(workflowInstances.id, id))
      .returning();
    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  private toRecord(row: typeof workflowInstances.$inferSelect): WorkflowInstanceRecord {
    return {
      id: row.id,
      taskId: row.taskId,
      projectId: row.projectId,
      type: row.type,
      status: row.status,
      currentStep: row.currentStep,
      steps: row.steps,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
