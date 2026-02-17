import { eq, and } from "drizzle-orm";
import { persona } from "@fennec/db";
import type { DB } from "../lib/db";

export async function getPersonas({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}): Promise<(typeof persona.$inferSelect)[]> {
  return db.select().from(persona).where(eq(persona.workspaceId, workspaceId));
}

export async function getPersona({
  db,
  personaId,
}: {
  db: DB;
  personaId: string;
}): Promise<typeof persona.$inferSelect | undefined> {
  const [row] = await db
    .select()
    .from(persona)
    .where(eq(persona.id, personaId))
    .limit(1);
  return row;
}

export async function getDefaultPersona({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}): Promise<typeof persona.$inferSelect | undefined> {
  const [row] = await db
    .select()
    .from(persona)
    .where(
      and(eq(persona.workspaceId, workspaceId), eq(persona.isDefault, true)),
    )
    .limit(1);
  return row;
}

export async function createPersona({
  db,
  workspaceId,
  name,
  avatar,
  role,
  instructions,
  isDefault,
}: {
  db: DB;
  workspaceId: string;
  name: string;
  avatar?: string;
  role: string;
  instructions: string;
  isDefault?: boolean;
}): Promise<typeof persona.$inferSelect> {
  const [row] = await db.transaction(async (tx) => {
    // If setting as default, unset current default first (atomic with insert)
    if (isDefault) {
      await tx
        .update(persona)
        .set({ isDefault: false })
        .where(
          and(
            eq(persona.workspaceId, workspaceId),
            eq(persona.isDefault, true),
          ),
        );
    }

    return tx
      .insert(persona)
      .values({
        workspaceId,
        name,
        avatar: avatar ?? "🤖",
        role,
        instructions,
        isDefault: isDefault ?? false,
      })
      .returning();
  });
  return row!;
}

export async function updatePersona({
  db,
  personaId,
  workspaceId,
  updates,
}: {
  db: DB;
  personaId: string;
  workspaceId?: string;
  updates: Partial<{
    name: string;
    avatar: string;
    role: string;
    instructions: string;
    isDefault: boolean;
  }>;
}): Promise<typeof persona.$inferSelect> {
  const [row] = await db.transaction(async (tx) => {
    // If setting as default, unset current default first (atomic with update)
    if (updates.isDefault && workspaceId) {
      await tx
        .update(persona)
        .set({ isDefault: false })
        .where(
          and(
            eq(persona.workspaceId, workspaceId),
            eq(persona.isDefault, true),
          ),
        );
    }

    return tx
      .update(persona)
      .set(updates)
      .where(eq(persona.id, personaId))
      .returning();
  });
  return row!;
}

export async function deletePersona({
  db,
  personaId,
  workspaceId,
}: {
  db: DB;
  personaId: string;
  workspaceId: string;
}): Promise<void> {
  // Ownership check: only delete if persona belongs to the workspace
  await db
    .delete(persona)
    .where(
      and(eq(persona.id, personaId), eq(persona.workspaceId, workspaceId)),
    );
}
