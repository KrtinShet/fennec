import { eq, and, asc, isNull } from "drizzle-orm";
import { skill } from "@fennec/db";
import type { DB } from "../lib/db";

export async function getSkills({
  db,
  workspaceId,
  projectId,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
}): Promise<(typeof skill.$inferSelect)[]> {
  if (projectId) {
    return db
      .select()
      .from(skill)
      .where(
        and(eq(skill.workspaceId, workspaceId), eq(skill.projectId, projectId)),
      )
      .orderBy(asc(skill.sortOrder));
  }
  return db
    .select()
    .from(skill)
    .where(and(eq(skill.workspaceId, workspaceId), isNull(skill.projectId)))
    .orderBy(asc(skill.sortOrder));
}

export async function createSkill({
  db,
  workspaceId,
  projectId,
  name,
  slug,
  type,
  content,
  sortOrder,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
  name: string;
  slug: string;
  type?: "instruction" | "rule" | "template";
  content: string;
  sortOrder?: number;
}): Promise<typeof skill.$inferSelect> {
  const [row] = await db
    .insert(skill)
    .values({
      workspaceId,
      projectId: projectId ?? null,
      name,
      slug,
      type: type ?? "instruction",
      content,
      sortOrder: sortOrder ?? 0,
    })
    .returning();
  return row!;
}

export async function updateSkill({
  db,
  skillId,
  workspaceId,
  updates,
}: {
  db: DB;
  skillId: string;
  workspaceId: string;
  updates: Partial<{
    name: string;
    slug: string;
    type: "instruction" | "rule" | "template";
    content: string;
    isActive: boolean;
    sortOrder: number;
  }>;
}): Promise<typeof skill.$inferSelect> {
  // Ownership check: only update if skill belongs to the workspace
  const [row] = await db
    .update(skill)
    .set(updates)
    .where(and(eq(skill.id, skillId), eq(skill.workspaceId, workspaceId)))
    .returning();
  return row!;
}

export async function deleteSkill({
  db,
  skillId,
  workspaceId,
}: {
  db: DB;
  skillId: string;
  workspaceId: string;
}): Promise<void> {
  // Ownership check: only delete if skill belongs to the workspace
  await db
    .delete(skill)
    .where(and(eq(skill.id, skillId), eq(skill.workspaceId, workspaceId)));
}

export async function reorderSkills({
  db,
  skillIds,
}: {
  db: DB;
  skillIds: string[];
}): Promise<void> {
  await db.transaction(async (tx) => {
    for (let i = 0; i < skillIds.length; i++) {
      await tx
        .update(skill)
        .set({ sortOrder: i })
        .where(eq(skill.id, skillIds[i]!));
    }
  });
}
