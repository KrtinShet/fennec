import { eq } from "drizzle-orm";
import { projects, type Database } from "@fennec/db";
import type { ProjectStore } from "../routes/projects.js";

export class DrizzleProjectStore implements ProjectStore {
  constructor(private db: Database) {}

  async listProjects() {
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
}
