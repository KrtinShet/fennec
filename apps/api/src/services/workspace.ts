import { type DB } from "../lib/db";
import { workspace, workspaceMember } from "@fennec/db";
import { eq, and } from "drizzle-orm";
import { NotFoundError, ConflictError } from "../lib/errors";

export async function getWorkspaces({
  db,
  userId,
}: {
  db: DB;
  userId: string;
}) {
  const rows = await db
    .select({ workspace })
    .from(workspace)
    .innerJoin(
      workspaceMember,
      and(
        eq(workspaceMember.workspaceId, workspace.id),
        eq(workspaceMember.userId, userId),
      ),
    );
  return rows.map((r) => r.workspace);
}

export async function getWorkspaceById({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  const [row] = await db
    .select()
    .from(workspace)
    .where(eq(workspace.id, workspaceId));
  if (!row) throw new NotFoundError("Workspace", workspaceId);
  return row;
}

export async function createWorkspace({
  db,
  userId,
  name,
  slug,
  description,
  accentColor,
}: {
  db: DB;
  userId: string;
  name: string;
  slug: string;
  description?: string;
  accentColor?: string;
}) {
  const existing = await db
    .select({ id: workspace.id })
    .from(workspace)
    .where(eq(workspace.slug, slug));
  if (existing.length > 0) {
    throw new ConflictError(`Workspace with slug "${slug}" already exists`);
  }

  const [created] = await db
    .insert(workspace)
    .values({ name, slug, description, accentColor, ownerId: userId })
    .returning();

  await db
    .insert(workspaceMember)
    .values({ workspaceId: created.id, userId, role: "owner" });

  return created;
}

export async function updateWorkspace({
  db,
  workspaceId,
  updates,
}: {
  db: DB;
  workspaceId: string;
  updates: Partial<{
    name: string;
    slug: string;
    description: string;
    accentColor: string;
  }>;
}) {
  const [updated] = await db
    .update(workspace)
    .set(updates)
    .where(eq(workspace.id, workspaceId))
    .returning();
  if (!updated) throw new NotFoundError("Workspace", workspaceId);
  return updated;
}

export async function deleteWorkspace({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  const [deleted] = await db
    .delete(workspace)
    .where(eq(workspace.id, workspaceId))
    .returning();
  if (!deleted) throw new NotFoundError("Workspace", workspaceId);
  return deleted;
}

export async function getWorkspaceMembers({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  return db
    .select()
    .from(workspaceMember)
    .where(eq(workspaceMember.workspaceId, workspaceId));
}

export async function addWorkspaceMember({
  db,
  workspaceId,
  userId,
  role,
}: {
  db: DB;
  workspaceId: string;
  userId: string;
  role: "owner" | "admin" | "member";
}) {
  const [member] = await db
    .insert(workspaceMember)
    .values({ workspaceId, userId, role })
    .returning();
  return member;
}

export async function updateMemberRole({
  db,
  memberId,
  role,
}: {
  db: DB;
  memberId: string;
  role: "owner" | "admin" | "member";
}) {
  const [updated] = await db
    .update(workspaceMember)
    .set({ role })
    .where(eq(workspaceMember.id, memberId))
    .returning();
  if (!updated) throw new NotFoundError("WorkspaceMember", memberId);
  return updated;
}

export async function removeWorkspaceMember({
  db,
  memberId,
}: {
  db: DB;
  memberId: string;
}) {
  const [removed] = await db
    .delete(workspaceMember)
    .where(eq(workspaceMember.id, memberId))
    .returning();
  if (!removed) throw new NotFoundError("WorkspaceMember", memberId);
  return removed;
}
