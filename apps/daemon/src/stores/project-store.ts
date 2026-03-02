import { eq } from "drizzle-orm";
import { projects, type Database } from "@fennec/db";
import type { ProjectStore } from "../routes/projects.js";

export class DrizzleProjectStore implements ProjectStore {
  constructor(private db: Database) {}

  async listProjects(filter?: { orgId?: string }) {
    if (filter?.orgId) {
      return this.db.select().from(projects).where(eq(projects.orgId, filter.orgId));
    }
    return this.db.select().from(projects);
  }

  async getProject(id: string) {
    const rows = await this.db
      .select()
      .from(projects)
      .where(eq(projects.id, id));
    return rows[0] ?? null;
  }

  async createProject(data: { name: string; path: string }) {
    const rows = await this.db
      .insert(projects)
      .values({
        name: data.name,
        repoPath: data.path,
      })
      .returning();
    return rows[0]!;
  }

  async updateProject(id: string, data: { name?: string; description?: string | null; config?: Record<string, unknown> }) {
    const setData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) setData["name"] = data.name;
    if (data.description !== undefined) setData["description"] = data.description;
    if (data.config !== undefined) setData["config"] = data.config;
    const rows = await this.db
      .update(projects)
      .set(setData)
      .where(eq(projects.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async updateProjectConfig(id: string, config: Record<string, unknown>) {
    const rows = await this.db
      .update(projects)
      .set({ config, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return rows[0] ?? null;
  }
}
