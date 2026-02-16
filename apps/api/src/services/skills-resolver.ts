import { eq, and, asc, isNull } from "drizzle-orm";
import { skill } from "@fennec/db";
import type { DB } from "../lib/db";

export interface ResolvedSkill {
  name: string;
  slug: string;
  type: "instruction" | "rule" | "template";
  content: string;
}

/**
 * Resolves active skills for a workspace + optional project.
 * Project-level skills override workspace-level skills with the same slug.
 */
export async function resolveSkills({
  db,
  workspaceId,
  projectId,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
}): Promise<ResolvedSkill[]> {
  // Fetch workspace-level skills (projectId IS NULL)
  const workspaceSkills = await db
    .select()
    .from(skill)
    .where(
      and(
        eq(skill.workspaceId, workspaceId),
        eq(skill.isActive, true),
        isNull(skill.projectId),
      ),
    )
    .orderBy(asc(skill.sortOrder));

  // Fetch project-level skills if projectId provided
  let projectSkills: typeof workspaceSkills = [];
  if (projectId) {
    projectSkills = await db
      .select()
      .from(skill)
      .where(
        and(
          eq(skill.workspaceId, workspaceId),
          eq(skill.projectId, projectId),
          eq(skill.isActive, true),
        ),
      )
      .orderBy(asc(skill.sortOrder));
  }

  // Merge: project skills override workspace skills by slug
  const slugMap = new Map<string, ResolvedSkill>();

  for (const s of workspaceSkills) {
    slugMap.set(s.slug, {
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
    });
  }
  for (const s of projectSkills) {
    slugMap.set(s.slug, {
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
    });
  }

  return Array.from(slugMap.values());
}
