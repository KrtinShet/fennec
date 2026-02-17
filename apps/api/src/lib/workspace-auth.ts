import { eq, and } from "drizzle-orm";
import { workspaceMember } from "@fennec/db";
import type { DB } from "./db";
import { ForbiddenError } from "./errors";

export async function requireWorkspaceMember(
  db: DB,
  userId: string,
  workspaceId: string,
): Promise<void> {
  const [member] = await db
    .select({ id: workspaceMember.id })
    .from(workspaceMember)
    .where(
      and(
        eq(workspaceMember.userId, userId),
        eq(workspaceMember.workspaceId, workspaceId),
      ),
    )
    .limit(1);
  if (!member) {
    throw new ForbiddenError("Not a member of this workspace");
  }
}
