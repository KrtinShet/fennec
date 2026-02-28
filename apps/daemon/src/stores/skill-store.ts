/**
 * DrizzleSkillStore — persistence layer for skills and skill invocations.
 *
 * Follows the same pattern as other Drizzle stores in the daemon:
 * class with Database constructor, drizzle query helpers, interface
 * defined in the route file.
 */

import { eq, and, isNull } from "drizzle-orm";
import {
  skills,
  skillInvocations,
  type Database,
  type Skill,
  type NewSkill,
  type SkillInvocation,
} from "@fennec/db";

// ── Store ──────────────────────────────────────────────

export class DrizzleSkillStore {
  constructor(private db: Database) {}

  async list(filter?: {
    projectId?: string;
    tags?: string[];
    scope?: string;
  }): Promise<Skill[]> {
    const conditions = [];

    if (filter?.projectId) {
      conditions.push(eq(skills.projectId, filter.projectId));
    }

    if (filter?.scope) {
      conditions.push(
        eq(
          skills.scope,
          filter.scope as "workflow" | "expertise" | "hybrid",
        ),
      );
    }

    let rows: Skill[];
    if (conditions.length === 0) {
      rows = await this.db.select().from(skills);
    } else if (conditions.length === 1) {
      rows = await this.db
        .select()
        .from(skills)
        .where(conditions[0]!);
    } else {
      rows = await this.db
        .select()
        .from(skills)
        .where(and(...conditions));
    }

    // Filter by tags in JS (jsonb array overlap)
    if (filter?.tags && filter.tags.length > 0) {
      const filterTags = new Set(filter.tags);
      rows = rows.filter((row) => {
        const rowTags = row.tags ?? [];
        return rowTags.some((t) => filterTags.has(t));
      });
    }

    return rows;
  }

  async get(id: string): Promise<Skill | null> {
    const rows = await this.db
      .select()
      .from(skills)
      .where(eq(skills.id, id));
    return rows[0] ?? null;
  }

  async getByName(
    name: string,
    projectId?: string | null,
  ): Promise<Skill | null> {
    const condition =
      projectId != null
        ? and(eq(skills.name, name), eq(skills.projectId, projectId))
        : and(eq(skills.name, name), isNull(skills.projectId));

    const rows = await this.db
      .select()
      .from(skills)
      .where(condition);
    return rows[0] ?? null;
  }

  async create(data: NewSkill): Promise<Skill> {
    const rows = await this.db
      .insert(skills)
      .values(data)
      .returning();
    return rows[0]!;
  }

  async update(id: string, data: Partial<NewSkill>): Promise<Skill | null> {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if (data.name !== undefined) values["name"] = data.name;
    if (data.description !== undefined) values["description"] = data.description;
    if (data.tags !== undefined) values["tags"] = data.tags;
    if (data.content !== undefined) values["content"] = data.content;
    if (data.scope !== undefined) values["scope"] = data.scope;
    if (data.autoInvocable !== undefined) values["autoInvocable"] = data.autoInvocable;
    if (data.userInvocable !== undefined) values["userInvocable"] = data.userInvocable;
    if (data.fileConstraints !== undefined) values["fileConstraints"] = data.fileConstraints;
    if (data.verificationCommands !== undefined) values["verificationCommands"] = data.verificationCommands;
    if (data.composedWith !== undefined) values["composedWith"] = data.composedWith;
    if (data.projectId !== undefined) values["projectId"] = data.projectId;
    if (data.source !== undefined) values["source"] = data.source;
    if (data.effectiveness !== undefined) values["effectiveness"] = data.effectiveness;
    if (data.version !== undefined) values["version"] = data.version;

    const rows = await this.db
      .update(skills)
      .set(values)
      .where(eq(skills.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(skills).where(eq(skills.id, id));
  }

  async recordInvocation(data: {
    skillId: string;
    taskId?: string;
    sessionId?: string;
    invocationType: string;
    success?: boolean;
  }): Promise<void> {
    await this.db.insert(skillInvocations).values({
      skillId: data.skillId,
      taskId: data.taskId ?? null,
      sessionId: data.sessionId ?? null,
      invocationType: data.invocationType as "auto" | "user" | "composed",
      success: data.success ?? null,
    });
  }

  async getInvocations(skillId: string): Promise<SkillInvocation[]> {
    return this.db
      .select()
      .from(skillInvocations)
      .where(eq(skillInvocations.skillId, skillId));
  }
}
