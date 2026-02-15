import { eq } from "drizzle-orm";
import { setupScript } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError, ValidationError } from "../lib/errors";

const MAX_SCRIPT_SIZE = 64 * 1024; // 64KB

export async function getSetupScript({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}) {
  const [row] = await db
    .select()
    .from(setupScript)
    .where(eq(setupScript.repositoryId, repositoryId));

  return row ?? null;
}

export async function upsertSetupScript({
  db,
  repositoryId,
  content,
}: {
  db: DB;
  repositoryId: string;
  content: string;
}) {
  if (!content.trim()) {
    throw new ValidationError("Script content cannot be empty");
  }

  if (content.length > MAX_SCRIPT_SIZE) {
    throw new ValidationError(
      `Script content exceeds maximum size of ${MAX_SCRIPT_SIZE / 1024}KB`,
    );
  }

  const existing = await db
    .select({ id: setupScript.id })
    .from(setupScript)
    .where(eq(setupScript.repositoryId, repositoryId));

  if (existing.length > 0) {
    const [row] = await db
      .update(setupScript)
      .set({ content })
      .where(eq(setupScript.repositoryId, repositoryId))
      .returning();
    return row;
  }

  const [row] = await db
    .insert(setupScript)
    .values({ repositoryId, content })
    .returning();

  return row;
}

export async function deleteSetupScript({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}) {
  const [row] = await db
    .delete(setupScript)
    .where(eq(setupScript.repositoryId, repositoryId))
    .returning();

  if (!row) throw new NotFoundError("SetupScript", repositoryId);
  return row;
}
