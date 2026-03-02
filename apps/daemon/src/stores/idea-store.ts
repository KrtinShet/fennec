import { eq, and, inArray } from "drizzle-orm";
import { ideas, projects, type Database } from "@fennec/db";
import type { IdeaStore } from "../routes/ideas.js";

export class DrizzleIdeaStore implements IdeaStore {
  constructor(private db: Database) {}

  async list(filter?: { projectId?: string; status?: string; orgId?: string }) {
    // orgId filter: get ideas for projects belonging to the org
    if (filter?.orgId) {
      const orgProjects = await this.db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.orgId, filter.orgId));
      const projectIds = orgProjects.map(p => p.id);
      if (projectIds.length === 0) return [];
      const conditions = [inArray(ideas.projectId, projectIds)];
      if (filter.projectId) conditions.push(eq(ideas.projectId, filter.projectId));
      if (filter.status) conditions.push(eq(ideas.status, filter.status as typeof ideas.status.enumValues[number]));
      return this.db
        .select()
        .from(ideas)
        .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
    }

    const conditions = [];
    if (filter?.projectId) {
      conditions.push(eq(ideas.projectId, filter.projectId));
    }
    if (filter?.status) {
      conditions.push(eq(ideas.status, filter.status as typeof ideas.status.enumValues[number]));
    }

    if (conditions.length === 0) {
      return this.db.select().from(ideas);
    }

    return this.db
      .select()
      .from(ideas)
      .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
  }

  async get(id: string) {
    const rows = await this.db
      .select()
      .from(ideas)
      .where(eq(ideas.id, id));
    return rows[0] ?? null;
  }

  async create(data: { projectId: string; title: string; content?: string }) {
    const rows = await this.db
      .insert(ideas)
      .values({
        projectId: data.projectId,
        title: data.title,
        content: data.content ?? null,
      })
      .returning();
    return rows[0]!;
  }

  async update(id: string, data: Record<string, unknown>) {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if ("title" in data) values["title"] = data["title"];
    if ("content" in data) values["content"] = data["content"];
    if ("status" in data) values["status"] = data["status"];
    if ("assignedTo" in data) values["assignedTo"] = data["assignedTo"];

    const rows = await this.db
      .update(ideas)
      .set(values)
      .where(eq(ideas.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async delete(id: string) {
    const rows = await this.db
      .delete(ideas)
      .where(eq(ideas.id, id))
      .returning();
    return rows.length > 0;
  }
}
