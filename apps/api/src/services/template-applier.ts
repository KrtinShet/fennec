import { getTemplate } from "@fennec/templates";
import { project, skill, persona, workspaceSetting } from "@fennec/db";
import type { DB } from "../lib/db";

export async function applyTemplate({
  db,
  workspaceId,
  templateId,
}: {
  db: DB;
  workspaceId: string;
  templateId: string;
}): Promise<{
  projectsCreated: number;
  skillsCreated: number;
  personasCreated: number;
  settingsApplied: number;
}> {
  const template = getTemplate(templateId);
  if (!template) {
    throw new Error(`Template not found: ${templateId}`);
  }

  // Create projects
  for (const p of template.projects) {
    await db.insert(project).values({
      workspaceId,
      name: p.name,
      description: p.description,
    });
  }

  // Create skills
  for (let i = 0; i < template.skills.length; i++) {
    const s = template.skills[i]!;
    await db.insert(skill).values({
      workspaceId,
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
      sortOrder: i,
    });
  }

  // Create personas
  for (let i = 0; i < template.personas.length; i++) {
    const p = template.personas[i]!;
    await db.insert(persona).values({
      workspaceId,
      name: p.name,
      role: p.role,
      avatar: p.avatar,
      instructions: p.instructions,
      isDefault: i === 0,
    });
  }

  // Apply settings
  const settingEntries = Object.entries(template.settings);
  for (const [key, value] of settingEntries) {
    await db
      .insert(workspaceSetting)
      .values({ workspaceId, key, value })
      .onConflictDoUpdate({
        target: [workspaceSetting.workspaceId, workspaceSetting.key],
        set: { value },
      });
  }

  return {
    projectsCreated: template.projects.length,
    skillsCreated: template.skills.length,
    personasCreated: template.personas.length,
    settingsApplied: settingEntries.length,
  };
}
