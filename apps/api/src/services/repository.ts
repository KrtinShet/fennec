import { eq } from "drizzle-orm";
import { repository, project } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError } from "../lib/errors";

export async function getRepositoriesByProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  return db
    .select()
    .from(repository)
    .where(eq(repository.projectId, projectId));
}

export async function getRepositoriesByWorkspace({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  return db
    .select({ repository })
    .from(repository)
    .innerJoin(project, eq(repository.projectId, project.id))
    .where(eq(project.workspaceId, workspaceId))
    .then((rows) => rows.map((r) => r.repository));
}

export async function getRepositoryById({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}) {
  const [row] = await db
    .select()
    .from(repository)
    .where(eq(repository.id, repositoryId));
  if (!row) throw new NotFoundError("Repository", repositoryId);
  return row;
}

export async function createRepository({
  db,
  projectId,
  url,
  owner,
  name,
  defaultBranch,
  label,
  languages,
}: {
  db: DB;
  projectId: string;
  url: string;
  owner?: string;
  name: string;
  defaultBranch?: string;
  label?: string;
  languages?: string[];
}) {
  const [row] = await db
    .insert(repository)
    .values({
      projectId,
      url,
      owner,
      name,
      defaultBranch,
      label,
      languages,
    })
    .returning();
  return row;
}

export async function updateRepository({
  db,
  repositoryId,
  updates,
}: {
  db: DB;
  repositoryId: string;
  updates: Partial<{
    url: string;
    owner: string;
    name: string;
    defaultBranch: string;
    label: string;
    languages: string[];
    status: string;
  }>;
}) {
  const [row] = await db
    .update(repository)
    .set(updates)
    .where(eq(repository.id, repositoryId))
    .returning();
  if (!row) throw new NotFoundError("Repository", repositoryId);
  return row;
}

export async function deleteRepository({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}) {
  const [row] = await db
    .delete(repository)
    .where(eq(repository.id, repositoryId))
    .returning();
  if (!row) throw new NotFoundError("Repository", repositoryId);
  return row;
}
