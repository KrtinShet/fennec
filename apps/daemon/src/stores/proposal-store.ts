import { eq, and, inArray } from "drizzle-orm";
import { proposals, projects, type Database } from "@fennec/db";
import type { ProposalStore } from "../routes/proposals.js";

export class DrizzleProposalStore implements ProposalStore {
  constructor(private db: Database) {}

  async list(filter?: { projectId?: string; status?: string; ideaId?: string; orgId?: string }) {
    // orgId filter: get proposals for projects belonging to the org
    if (filter?.orgId) {
      const orgProjects = await this.db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.orgId, filter.orgId));
      const projectIds = orgProjects.map(p => p.id);
      if (projectIds.length === 0) return [];
      const conditions = [inArray(proposals.projectId, projectIds)];
      if (filter.projectId) conditions.push(eq(proposals.projectId, filter.projectId));
      if (filter.status) conditions.push(eq(proposals.status, filter.status as typeof proposals.status.enumValues[number]));
      if (filter.ideaId) conditions.push(eq(proposals.ideaId, filter.ideaId));
      return this.db
        .select()
        .from(proposals)
        .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
    }

    const conditions = [];
    if (filter?.projectId) {
      conditions.push(eq(proposals.projectId, filter.projectId));
    }
    if (filter?.status) {
      conditions.push(eq(proposals.status, filter.status as typeof proposals.status.enumValues[number]));
    }
    if (filter?.ideaId) {
      conditions.push(eq(proposals.ideaId, filter.ideaId));
    }

    if (conditions.length === 0) {
      return this.db.select().from(proposals);
    }

    return this.db
      .select()
      .from(proposals)
      .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
  }

  async get(id: string) {
    const rows = await this.db
      .select()
      .from(proposals)
      .where(eq(proposals.id, id));
    return rows[0] ?? null;
  }

  async create(data: { projectId: string; title: string; ideaId?: string; description?: string }) {
    const rows = await this.db
      .insert(proposals)
      .values({
        projectId: data.projectId,
        title: data.title,
        ideaId: data.ideaId ?? null,
        description: data.description ?? null,
      })
      .returning();
    return rows[0]!;
  }

  async update(id: string, data: Record<string, unknown>) {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if ("title" in data) values["title"] = data["title"];
    if ("description" in data) values["description"] = data["description"];
    if ("status" in data) values["status"] = data["status"];
    if ("reviewNote" in data) values["reviewNote"] = data["reviewNote"];

    const rows = await this.db
      .update(proposals)
      .set(values)
      .where(eq(proposals.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async submit(id: string) {
    const rows = await this.db
      .update(proposals)
      .set({ status: "pending", updatedAt: new Date() })
      .where(eq(proposals.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async approve(id: string, reviewNote?: string) {
    const values: Record<string, unknown> = {
      status: "approved",
      updatedAt: new Date(),
    };
    if (reviewNote !== undefined) values["reviewNote"] = reviewNote;

    const rows = await this.db
      .update(proposals)
      .set(values)
      .where(eq(proposals.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async reject(id: string, reviewNote: string) {
    const rows = await this.db
      .update(proposals)
      .set({
        status: "rejected",
        reviewNote,
        updatedAt: new Date(),
      })
      .where(eq(proposals.id, id))
      .returning();
    return rows[0] ?? null;
  }
}
