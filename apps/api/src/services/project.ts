import { eq } from "drizzle-orm";
import { project } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError } from "../lib/errors";

export async function getProjectsByWorkspace({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  return db.select().from(project).where(eq(project.workspaceId, workspaceId));
}

export async function getProjectById({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  const [row] = await db
    .select()
    .from(project)
    .where(eq(project.id, projectId));
  if (!row) throw new NotFoundError("Project", projectId);
  return row;
}

export async function createProject({
  db,
  workspaceId,
  name,
  description,
  repoUrl,
  repoOwner,
  repoName,
  defaultBranch,
  languages,
}: {
  db: DB;
  workspaceId: string;
  name: string;
  description?: string;
  repoUrl?: string;
  repoOwner?: string;
  repoName?: string;
  defaultBranch?: string;
  languages?: string[];
}) {
  const [row] = await db
    .insert(project)
    .values({
      workspaceId,
      name,
      description,
      repoUrl,
      repoOwner,
      repoName,
      defaultBranch,
      languages,
    })
    .returning();
  return row;
}

export async function updateProject({
  db,
  projectId,
  updates,
}: {
  db: DB;
  projectId: string;
  updates: Partial<{
    name: string;
    description: string;
    repoUrl: string;
    repoOwner: string;
    repoName: string;
    defaultBranch: string;
    languages: string[];
    status: "active" | "archived";
  }>;
}) {
  const [row] = await db
    .update(project)
    .set(updates)
    .where(eq(project.id, projectId))
    .returning();
  if (!row) throw new NotFoundError("Project", projectId);
  return row;
}

export async function deleteProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  const [row] = await db
    .delete(project)
    .where(eq(project.id, projectId))
    .returning();
  if (!row) throw new NotFoundError("Project", projectId);
  return row;
}

export async function archiveProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  return updateProject({ db, projectId, updates: { status: "archived" } });
}
